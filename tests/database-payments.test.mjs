// Aplica todas as migrações em um Postgres local, em memória, e percorre o pagamento.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test, { before } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const migrations = new URL('../supabase/migrations/', import.meta.url)
const db = new PGlite({ extensions: { pgcrypto } })
let admin

// O mínimo do Supabase de que as migrações dependem, com os privilégios padrão antigos,
// que são o cenário mais permissivo.
const supabaseStub = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
grant execute on function auth.uid() to public;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$
  select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`

async function as(role, uid, sql, params = []) {
  await db.query(`select set_config('app.uid', $1, false)`, [uid ?? ''])
  await db.exec(`set role ${role}`)
  try {
    return (await db.query(sql, params)).rows[0]
  } finally {
    await db.exec('reset role')
  }
}

const one = async (sql, params) => (await db.query(sql, params)).rows[0]

async function newUser(email) {
  return (await one('insert into auth.users (email) values ($1) returning id', [email])).id
}

async function newEnrollment(email) {
  const student = await newUser(email)
  const { r } = await as('authenticated', student, `select public.start_enrollment('ensino-medio') r`)
  return { student, enrollment: r.enrollment_id }
}

const enrollmentStatus = async (id) => (await one('select status from public.enrollments where id = $1', [id])).status

before(async () => {
  await db.exec(supabaseStub)
  const files = readdirSync(migrations).filter((file) => file.endsWith('.sql')).sort()
  for (const file of files) await db.exec(readFileSync(new URL(file, migrations), 'utf8'))
  // Executar de novo não pode falhar.
  await db.exec(readFileSync(new URL('20261229190000_aviso_lead.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261229130000_stripe_encceja.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261229170000_parcelar_mercado_pago.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261229180000_parcelas_sem_juros.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261229010000_fotos_provas.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261228220000_certificado_anexo.sql', migrations), 'utf8'))
  await db.exec(readFileSync(new URL('20261228210000_correcoes_urgentes.sql', migrations), 'utf8'))

  admin = await newUser('admin@teste.local')
  await db.exec(`
    alter table public.profiles disable trigger user;
    update public.profiles set role = 'admin' where id = '${admin}';
    alter table public.profiles enable trigger user;
    update public.site_settings set pix_key = 'chave', pix_recipient_name = 'Teste', mercadopago_ready = true, default_exam_url = 'https://prova.test/' where id = 1;
    update public.offers set price_cents = 10000;
  `)
})

test('student sends a Pix proof and staff approves it', async () => {
  const { student, enrollment } = await newEnrollment('pix@teste.local')
  const path = `${student}/${enrollment}/comprovante.pdf`
  const { r } = await as('authenticated', student, 'select public.submit_pix_proof($1, $2) r', [enrollment, path])
  assert.equal(r.status, 'pendente')
  assert.equal(r.amount_cents, 10000)
  assert.equal(await enrollmentStatus(enrollment), 'pagamento_em_analise')

  await assert.rejects(as('authenticated', student, `select public.review_manual_payment($1, true, '')`, [r.payment_id]), /Sem permissão/)
  await as('authenticated', admin, `select public.review_manual_payment($1, true, '')`, [r.payment_id])
  assert.equal(await enrollmentStatus(enrollment), 'ativa')
  await assert.rejects(as('authenticated', student, 'select public.submit_pix_proof($1, $2)', [enrollment, path]), /não aceita novo comprovante/)
})

test('refused Pix goes back to waiting for payment', async () => {
  const { student, enrollment } = await newEnrollment('recusa@teste.local')
  const { r } = await as('authenticated', student, 'select public.submit_pix_proof($1, $2) r', [enrollment, `${student}/${enrollment}/a.png`])
  await as('authenticated', admin, `select public.review_manual_payment($1, false, 'Valor diferente')`, [r.payment_id])
  assert.equal(await enrollmentStatus(enrollment), 'aguardando_pagamento')
})

test('Mercado Pago webhook activates the enrollment only with the right amount', async () => {
  const { student, enrollment } = await newEnrollment('mp@teste.local')
  await db.query(
    `insert into public.payments (enrollment_id, profile_id, method, amount_cents, provider, external_reference)
     values ($1, $2, 'cartao', 10000, 'mercadopago', 'ref-1')`, [enrollment, student])
  const apply = `select public.apply_mercadopago_payment('99', 'ref-1', 'approved', $1) r`

  for (const role of ['anon', 'authenticated']) {
    await assert.rejects(as(role, student, apply, [10000]), /permission denied/)
  }
  assert.equal((await as('service_role', null, apply, [100])).r.reason, 'amount_mismatch')
  assert.equal(await enrollmentStatus(enrollment), 'aguardando_pagamento')
  assert.equal((await as('service_role', null, apply, [10000])).r.applied, true)
  assert.equal(await enrollmentStatus(enrollment), 'ativa')

  // Reembolso de outro pagamento não vale; o do mesmo muda só o financeiro.
  const refund = `select public.apply_mercadopago_payment($1, 'ref-1', 'refunded', 10000) r`
  assert.equal((await as('service_role', null, refund, ['77'])).r.reason, 'already_final')
  assert.equal((await as('service_role', null, refund, ['99'])).r.status, 'estornado')
  assert.equal((await as('service_role', null, apply, [10000])).r.reason, 'already_final')
  assert.equal(await enrollmentStatus(enrollment), 'ativa')
})

test('external link proof is registered for review', async () => {
  const method = await one(
    `insert into public.payment_methods (name, method_type, is_active, public_config)
     values ('Link', 'external_link', true, '{"checkout_url":"https://pagamento.test/x"}') returning id`)
  const { student, enrollment } = await newEnrollment('link@teste.local')
  await as('authenticated', student, 'select public.start_external_payment($1, $2, $3)', [enrollment, method.id, `${student}/${enrollment}/a.jpg`])
  assert.equal(await enrollmentStatus(enrollment), 'pagamento_em_analise')
  await db.query('delete from public.payments where payment_method_id = $1', [method.id])
  await db.query('delete from public.payment_methods where id = $1', [method.id])
})

test('student cannot create or change an enrollment directly', async () => {
  const student = await newUser('fraude@teste.local')
  await assert.rejects(as('authenticated', student,
    `insert into public.enrollments (profile_id, course_id, offer_id, status, certificate_status, certificate_code)
     select $1, course_id, id, 'aguardando_pagamento', 'emitido', 'FALSO' from public.offers limit 1`, [student]), /permission denied/)

  const own = await newEnrollment('fraude2@teste.local')
  // Mesmo que um UPDATE direto volte a ser permitido, o gatilho protege os campos.
  await db.exec(`grant update on public.enrollments to authenticated;
    create policy teste_update on public.enrollments for update to authenticated using (true) with check (true);`)
  await assert.rejects(as('authenticated', own.student, `update public.enrollments set status = 'ativa' where id = $1`, [own.enrollment]), /só a equipe altera/)
    .finally(() => db.exec('drop policy teste_update on public.enrollments; revoke update on public.enrollments from authenticated'))
  assert.equal(await enrollmentStatus(own.enrollment), 'aguardando_pagamento')
})

test('course texts do not expose internal configuration', async () => {
  const { rows } = await db.query('select summary from public.courses')
  for (const { summary } of rows) assert.doesNotMatch(summary, /configurad|checkout/i)
})

test('staff attaches the certificate and only its student reads it', async () => {
  const own = await newEnrollment('cert@teste.local')
  const other = await newEnrollment('cert2@teste.local')
  await db.exec('grant select, insert, update, delete on storage.objects to authenticated')
  const upload = (uid, path) => as('authenticated', uid, `insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [path])
  const attach = (uid, id, path, ok = true) => as('authenticated', uid, 'select public.admin_attach_certificate($1, $2, $3) r', [id, path, ok])
  const visible = async (uid) => Number((await as('authenticated', uid, `select count(*) n from storage.objects where bucket_id = 'certificates'`)).n)
  const path = `${own.student}/${own.enrollment}/a.pdf`

  assert.equal((await one(`select public from storage.buckets where id = 'certificates'`)).public, false)
  await assert.rejects(upload(own.student, path), /row-level security/)
  await upload(admin, path)
  assert.equal(await visible(own.student), 0)

  await assert.rejects(attach(own.student, own.enrollment, path), /Sem permissão/)
  await assert.rejects(attach(admin, own.enrollment, path, false), /Confirme/)
  await assert.rejects(attach(admin, other.enrollment, path), /não encontrado/)
  await assert.rejects(attach(admin, own.enrollment, `${own.student}/${own.enrollment}/nao-existe.pdf`), /não encontrado/)
  await attach(admin, own.enrollment, path)

  assert.equal(await visible(own.student), 1)
  assert.equal(await visible(other.student), 0)
  await assert.rejects(as('authenticated', own.student, `update public.certificate_files set storage_path = 'x'`), /permission denied/)
  await assert.rejects(as('anon', null, 'select * from public.certificate_files'), /permission denied/)

  const second = `${own.student}/${own.enrollment}/b.pdf`
  await upload(admin, second)
  assert.equal((await attach(admin, own.enrollment, second)).r.previous_path, path)
  await as('authenticated', own.student, 'delete from storage.objects where name = $1', [second])
  assert.equal(await visible(own.student), 1)

  await assert.rejects(as('authenticated', own.student, 'select public.admin_remove_certificate($1)', [own.enrollment]), /Sem permissão/)
  await as('authenticated', admin, 'select public.admin_remove_certificate($1)', [own.enrollment])
  assert.equal(await visible(own.student), 0)

  await db.query(`update public.enrollments set status = 'reprovada' where id = $1`, [own.enrollment])
  await assert.rejects(attach(admin, own.enrollment, second), /reprovada/)
})

test('visitors only open proof photos that are published with consent', async () => {
  const student = await newUser('prova@teste.local')
  await db.exec('grant select, insert, update, delete on storage.objects to authenticated; grant select on storage.objects to anon')
  const upload = (uid, name) => as('authenticated', uid, `insert into storage.objects (bucket_id, name) values ('proof-photos', $1)`, [name])
  const seen = async (role, uid) => [
    Number((await as(role, uid, 'select count(id) n from public.proof_photos')).n),
    Number((await as(role, uid, `select count(*) n from storage.objects where bucket_id = 'proof-photos'`)).n),
  ]
  const add = (uid, name, consent, published) => as('authenticated', uid,
    'insert into public.proof_photos (storage_path, consent_granted, is_published) values ($1, $2, $3)', [name, consent, published])

  assert.equal((await one(`select public from storage.buckets where id = 'proof-photos'`)).public, false)
  await assert.rejects(upload(student, 'a.jpg'), /row-level security/)
  await assert.rejects(add(student, 'a.jpg', true, true), /row-level security/)
  await upload(admin, 'a.jpg')
  await assert.rejects(add(admin, 'a.jpg', false, true), /requires_consent/)
  await add(admin, 'a.jpg', true, false)
  assert.deepEqual(await seen('anon', null), [0, 0])
  assert.deepEqual(await seen('authenticated', student), [0, 0])
  assert.deepEqual(await seen('authenticated', admin), [1, 1])

  await as('authenticated', admin, 'update public.proof_photos set is_published = true')
  assert.deepEqual(await seen('anon', null), [1, 1])
  await assert.rejects(as('anon', null, 'select created_by from public.proof_photos'), /permission denied/)
  await as('authenticated', student, 'delete from public.proof_photos')
  await as('authenticated', admin, 'update public.proof_photos set is_published = false')
  assert.deepEqual(await seen('anon', null), [0, 0])
  await as('authenticated', admin, 'delete from public.proof_photos')
  assert.deepEqual(await seen('authenticated', admin), [0, 1])
})

test('Stripe sells only the exam prep course and confirms it from the server', async () => {
  const prep = await one(`select id, published from public.courses where slug = 'preparatorio-encceja'`)
  assert.equal(prep.published, false)
  assert.equal((await one('select stripe_ready r from public.site_settings where id = 1')).r, false)
  const status = async () => (await as('anon', null, `select public.checkout_status('preparatorio-encceja-oferta') r`)).r
  await db.exec(`update public.offers set price_cents = 55000 where slug = 'preparatorio-encceja-oferta'`)
  assert.equal((await status()).checkout_available, false)

  await db.exec(`update public.courses set published = true where slug = 'preparatorio-encceja'; update public.site_settings set stripe_ready = true where id = 1`)
  assert.equal((await status()).price_cents, 55000)
  const methods = async (slug) => (await as('anon', null, 'select public.get_checkout_payment_methods((select id from public.courses where slug = $1)) r', [slug])).r.methods.map((m) => m.method_type)
  // mercadopago_ready já está ligado neste teste: mesmo assim o parcelamento do preparatório nasce fechado.
  assert.deepEqual(await methods('preparatorio-encceja'), ['stripe_checkout'])
  await db.exec(`update public.site_settings set mercadopago_prep_ready = true, mercadopago_ready = false where id = 1`)
  assert.deepEqual(await methods('preparatorio-encceja'), ['stripe_checkout', 'mercadopago_api'])
  const free = async () => (await as('anon', null, `select public.get_checkout_payment_methods((select id from public.courses where slug = 'preparatorio-encceja')) r`)).r.methods[1].public_config.interest_free
  assert.equal(await free(), 0)
  await db.exec(`update public.site_settings set mercadopago_interest_free = 2 where id = 1`)
  assert.equal(await free(), 2)
  assert.ok(!(await methods('ensino-medio')).includes('mercadopago_api'))
  await db.exec(`update public.site_settings set mercadopago_prep_ready = false, mercadopago_ready = true where id = 1`)
  assert.ok(!(await methods('ensino-medio')).includes('stripe_checkout'))

  const student = await newUser('stripe@teste.local')
  const { r: start } = await as('authenticated', student, `select public.start_enrollment('preparatorio-encceja') r`)
  const enrollment = start.enrollment_id
  const prepare = (uid, id = enrollment, role = 'service_role') => as(role, null, 'select public.prepare_stripe_payment($1, $2) r', [id, uid])
  const apply = async (id, session, intent, result, amount, currency = 'brl') =>
    (await as('service_role', null, 'select public.apply_stripe_payment($1, $2, $3, $4, $5, $6) r', [id, session, intent, result, amount, currency])).r
  const paid = async (id) => (await one('select status from public.payments where id = $1', [id])).status

  for (const role of ['anon', 'authenticated']) await assert.rejects(prepare(student, enrollment, role), /permission denied/)
  await assert.rejects(as('authenticated', student, `select public.apply_stripe_payment($1, '', '', 'paid', 55000, 'brl')`, [enrollment]), /permission denied/)
  await assert.rejects(prepare(admin), /Sem permissão/)
  const medio = await newEnrollment('stripe-medio@teste.local')
  await assert.rejects(prepare(medio.student, medio.enrollment), /Checkout indisponível/)

  const first = (await prepare(student)).r
  assert.equal(first.amount_cents, 55000)
  assert.equal((await prepare(student)).r.payment_id, first.payment_id)

  // Sessão vencida libera uma cobrança nova; o aviso atrasado dela não atrapalha.
  assert.equal((await apply(first.payment_id, 'cs_1', '', 'failed', 55000)).applied, true)
  const second = (await prepare(student)).r
  assert.notEqual(second.payment_id, first.payment_id)
  assert.equal((await apply(first.payment_id, 'cs_1', '', 'pending', 55000)).reason, 'already_final')

  assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', 'paid', 100)).reason, 'amount_mismatch')
  assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', 'paid', 55000, 'usd')).reason, 'amount_mismatch')
  assert.equal(await enrollmentStatus(enrollment), 'aguardando_pagamento')
  assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', 'pending', 55000)).applied, true)
  assert.equal((await apply(second.payment_id, 'cs_9', 'pi_9', 'paid', 55000)).reason, 'reference_mismatch')
  assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', 'paid', 55000)).status, 'confirmado')
  assert.equal(await enrollmentStatus(enrollment), 'ativa')
  for (const late of ['paid', 'pending', 'failed']) assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', late, 55000)).reason, 'already_final')
  await assert.rejects(prepare(student), /não aceita novo pagamento/)

  assert.equal((await apply(second.payment_id, '', 'pi_2', 'refunded', 55000)).status, 'estornado')
  assert.equal(await paid(second.payment_id), 'estornado')
  assert.equal((await apply(second.payment_id, 'cs_2', 'pi_2', 'paid', 55000)).reason, 'already_final')
  assert.equal(await enrollmentStatus(enrollment), 'ativa')

  await db.query(`insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [`${student}/${enrollment}/a.pdf`])
  await assert.rejects(as('authenticated', admin, 'select public.admin_attach_certificate($1, $2, true)', [enrollment, `${student}/${enrollment}/a.pdf`]), /não emite certificado/)
})

const registerLead = async (phone, stage = 'Ensino Médio') =>
  (await as('anon', null, `select public.register_lead('Maria Silva', $1, $2, '', 'formulario', '/', 'ok', '', '', '', '', '', '', '') id`, [phone, stage])).id

test('a new lead is saved even when the alert cannot be sent', async () => {
  // Aqui o pg_net ainda não existe: a chamada falha e o contato fica.
  const id = await registerLead('88999990001')
  assert.equal((await one('select count(*)::int n from public.leads where id = $1', [id])).n, 1)
})

test('a new lead calls the alert with its id only, once', async () => {
  await db.exec(`
    create schema net;
    create table net.calls (url text, body jsonb);
    create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000)
    returns bigint language sql as $$ insert into net.calls values (url, body); select 1::bigint $$;
  `)
  const id = await registerLead('88999990002')
  const { rows } = await db.query('select * from net.calls')
  assert.equal(rows.length, 1)
  assert.match(rows[0].url, /\/functions\/v1\/notify-lead$/)
  assert.deepEqual(rows[0].body, { lead_id: id })

  const claim = (lead) => as('service_role', null, 'select public.claim_lead_alert($1) r', [lead])
  await assert.rejects(as('anon', null, 'select public.claim_lead_alert($1)', [id]), /permission denied/)
  await assert.rejects(as('authenticated', admin, 'select public.claim_lead_alert($1)', [id]), /permission denied/)
  assert.equal((await claim(id)).r.phone, '88999990002')
  assert.equal((await claim(id)).r, null)

  // Mesmo telefone e etapa em seguida não avisa de novo; outra etapa avisa.
  assert.equal((await claim(await registerLead('88999990002'))).r, null)
  assert.ok((await claim(await registerLead('88999990002', 'Ensino Fundamental'))).r)

  const old = await registerLead('88999990003')
  await db.query(`update public.leads set created_at = now() - interval '2 hours' where id = $1`, [old])
  assert.equal((await claim(old)).r, null)

  await as('service_role', null, `select public.finish_lead_alert($1, 'enviado')`, [id])
  assert.equal((await one('select result from private.lead_alerts where lead_id = $1', [id])).result, 'enviado')
})

test('a visitor can add answers to a recent contact, and only valid codes', async () => {
  const { id } = await one(`insert into public.leads (full_name, phone, consent, source) values ('Ana Lima', '88999997777', true, 'hero-whatsapp') returning id`)
  const save = (source, stage = 'Ensino Médio') => as('anon', null, 'select public.save_lead_answers($1, $2, $3)', [id, source, stage])
  const current = async () => (await one('select source, stage_interest from public.leads where id = $1', [id]))
  await save('<script>')
  await save('percurso:emprego:prova', 'outra coisa')
  assert.equal((await current()).source, 'hero-whatsapp')
  await save('percurso:faculdade:dinheiro:preparar:i')
  assert.deepEqual(await current(), { source: 'percurso:faculdade:dinheiro:preparar:i', stage_interest: 'Ensino Médio' })
  await db.query(`update public.leads set created_at = now() - interval '2 days' where id = $1`, [id])
  await save('percurso:sonho')
  assert.equal((await current()).source, 'percurso:faculdade:dinheiro:preparar:i')
})
