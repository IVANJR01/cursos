-- Fase 3 — matrícula, checkout e Pix manual.
-- Idempotente. Não altera as migrações das Fases 1 e 2.
-- Rode depois de 20261221153000_fase2_presell.sql, no projeto novo.
-- Não execute no projeto antigo.
--
-- O PostgreSQL não permite usar um valor novo de enum na mesma transação em que ele é criado.
-- Por isso os status continuam os da Fase 1:
--   awaiting_payment = enrollments.status 'aguardando_pagamento'
--   pending          = payments.status 'pendente'
--   paid             = payments.status 'confirmado'

alter table public.site_settings
  add column if not exists pix_key text not null default '',
  add column if not exists pix_recipient_name text not null default '',
  add column if not exists mercadopago_ready boolean not null default false;

alter table public.enrollments
  add column if not exists lead_id uuid references public.leads (id) on delete set null,
  add column if not exists utm_source text not null default '',
  add column if not exists utm_medium text not null default '',
  add column if not exists utm_campaign text not null default '',
  add column if not exists utm_content text not null default '',
  add column if not exists utm_term text not null default '',
  add column if not exists fbclid text not null default '',
  add column if not exists gclid text not null default '';

alter table public.payments
  add column if not exists provider text not null default '',
  add column if not exists proof_storage_path text not null default '',
  add column if not exists external_reference text not null default '',
  add column if not exists mp_preference_id text not null default '',
  add column if not exists mp_payment_id text not null default '';

create unique index if not exists payments_mp_payment_id_uidx
  on public.payments (mp_payment_id)
  where mp_payment_id <> '';

create index if not exists payments_enrollment_id_idx on public.payments (enrollment_id);
create index if not exists enrollments_lead_id_idx on public.enrollments (lead_id);

-- Copia a chave Pix antiga, se o admin já tiver preenchido payment_settings.
update public.site_settings s
set
  pix_key = p.pix_key,
  pix_recipient_name = p.pix_holder_name
from public.payment_settings p
where s.id = 1
  and p.id = 1
  and s.pix_key = ''
  and length(trim(p.pix_key)) > 0;

create or replace function private.payment_ready(p_offer public.offers)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_offer.active
    and p_offer.price_cents > 0
    and exists (
      select 1
      from public.site_settings s
      where s.id = 1
        and (
          (length(trim(s.pix_key)) > 0 and length(trim(s.pix_recipient_name)) > 0)
          or s.mercadopago_ready = true
        )
    );
$$;

create or replace function public.checkout_status(p_offer_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_offer public.offers;
  v_settings public.site_settings;
  v_ready boolean;
begin
  select * into v_offer
  from public.offers o
  where o.slug = p_offer_slug and o.active = true;

  if v_offer.id is null then
    return jsonb_build_object('found', false, 'checkout_available', false, 'price_cents', 0);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  v_ready := private.payment_ready(v_offer);

  return jsonb_build_object(
    'found', true,
    'offer_slug', v_offer.slug,
    'price_cents', case when v_ready then v_offer.price_cents else 0 end,
    'currency', v_offer.currency,
    'pix_enabled', v_ready and length(trim(coalesce(v_settings.pix_key, ''))) > 0 and length(trim(coalesce(v_settings.pix_recipient_name, ''))) > 0,
    'card_enabled', v_ready and coalesce(v_settings.mercadopago_ready, false),
    'checkout_available', v_ready
  );
end;
$$;

create or replace function public.checkout_instructions(p_enrollment_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_offer public.offers;
  v_settings public.site_settings;
  v_pix boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Não autenticado';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null then
    raise exception 'Matrícula não encontrada';
  end if;
  if v_enrollment.profile_id <> (select auth.uid()) and not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  if not private.payment_ready(v_offer) then
    return jsonb_build_object('checkout_available', false, 'price_cents', 0);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  v_pix := length(trim(v_settings.pix_key)) > 0 and length(trim(v_settings.pix_recipient_name)) > 0;

  return jsonb_build_object(
    'checkout_available', true,
    'price_cents', v_offer.price_cents,
    'currency', v_offer.currency,
    'pix_enabled', v_pix,
    'pix_key', case when v_pix then v_settings.pix_key else '' end,
    'pix_recipient_name', case when v_pix then v_settings.pix_recipient_name else '' end,
    'pix_holder_name', case when v_pix then v_settings.pix_recipient_name else '' end,
    'mercadopago_ready', v_settings.mercadopago_ready,
    'card_enabled', v_settings.mercadopago_ready,
    'enrollment_status', v_enrollment.status
  );
end;
$$;

-- Devolve o id do lead sem abrir SELECT anônimo na tabela.
create or replace function public.register_lead(
  p_full_name text,
  p_phone text,
  p_stage_interest text,
  p_course_slug text,
  p_source text,
  p_page_path text,
  p_consent_text text,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_utm_content text,
  p_utm_term text,
  p_fbclid text,
  p_gclid text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.leads (
    full_name, phone, stage_interest, course_slug, source, page_path,
    consent, consent_text, utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid
  ) values (
    left(trim(p_full_name), 80),
    left(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 13),
    left(coalesce(p_stage_interest, ''), 80),
    left(coalesce(p_course_slug, ''), 80),
    left(coalesce(p_source, 'formulario'), 40),
    left(coalesce(p_page_path, ''), 200),
    true,
    left(coalesce(p_consent_text, ''), 500),
    left(coalesce(p_utm_source, ''), 120),
    left(coalesce(p_utm_medium, ''), 120),
    left(coalesce(p_utm_campaign, ''), 120),
    left(coalesce(p_utm_content, ''), 120),
    left(coalesce(p_utm_term, ''), 120),
    left(coalesce(p_fbclid, ''), 200),
    left(coalesce(p_gclid, ''), 200)
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.start_enrollment(
  p_course_slug text,
  p_lead_id uuid default null,
  p_utm_source text default '',
  p_utm_medium text default '',
  p_utm_campaign text default '',
  p_utm_content text default '',
  p_utm_term text default '',
  p_fbclid text default '',
  p_gclid text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course public.courses;
  v_offer public.offers;
  v_enrollment public.enrollments;
  v_lead uuid;
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;
  if private.current_app_role() <> 'aluno' then
    raise exception 'A matrícula é feita com uma conta de aluno';
  end if;

  select * into v_course
  from public.courses c
  where c.slug = p_course_slug and c.published = true;
  if v_course.id is null then
    raise exception 'Curso não encontrado';
  end if;

  select * into v_offer
  from public.offers o
  where o.course_id = v_course.id and o.active = true
  order by o.created_at
  limit 1;
  if v_offer.id is null then
    raise exception 'Não há oferta ativa';
  end if;

  if not private.payment_ready(v_offer) then
    return jsonb_build_object('checkout_available', false, 'price_cents', 0);
  end if;

  if p_lead_id is not null and exists (select 1 from public.leads l where l.id = p_lead_id) then
    v_lead := p_lead_id;
  end if;

  insert into public.enrollments (
    profile_id, course_id, offer_id, status, lead_id,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid
  ) values (
    v_uid, v_course.id, v_offer.id, 'aguardando_pagamento', v_lead,
    left(coalesce(p_utm_source, ''), 120),
    left(coalesce(p_utm_medium, ''), 120),
    left(coalesce(p_utm_campaign, ''), 120),
    left(coalesce(p_utm_content, ''), 120),
    left(coalesce(p_utm_term, ''), 120),
    left(coalesce(p_fbclid, ''), 200),
    left(coalesce(p_gclid, ''), 200)
  )
  on conflict (profile_id, course_id) do update
    set updated_at = public.enrollments.updated_at
  returning * into v_enrollment;

  return jsonb_build_object(
    'checkout_available', true,
    'enrollment_id', v_enrollment.id,
    'status', v_enrollment.status,
    'price_cents', v_offer.price_cents,
    'course_title', v_course.title,
    'offer_id', v_offer.id
  );
end;
$$;

create or replace function public.submit_pix_proof(
  p_enrollment_id uuid,
  p_proof_storage_path text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_enrollment public.enrollments;
  v_offer public.offers;
  v_settings public.site_settings;
  v_payment public.payments;
  v_path text := trim(coalesce(p_proof_storage_path, ''));
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null or v_enrollment.profile_id <> v_uid then
    raise exception 'Sem permissão';
  end if;
  if v_enrollment.status in ('ativa', 'concluida', 'cancelada') then
    raise exception 'Esta matrícula não aceita novo comprovante';
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  select * into v_settings from public.site_settings s where s.id = 1;
  if not private.payment_ready(v_offer)
     or length(trim(v_settings.pix_key)) = 0
     or length(trim(v_settings.pix_recipient_name)) = 0 then
    raise exception 'Pix manual indisponível';
  end if;

  if v_path !~ ('^' || v_uid::text || '/' || v_enrollment.id::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'Caminho do comprovante inválido';
  end if;
  if v_path !~* '\.(pdf|jpg|jpeg|png|webp)$' then
    raise exception 'Tipo de comprovante inválido';
  end if;

  select * into v_payment
  from public.payments p
  where p.enrollment_id = v_enrollment.id
    and p.provider = 'pix_manual'
    and p.status = 'pendente'
  order by p.created_at desc
  limit 1;

  if v_payment.id is null then
    insert into public.payments (
      enrollment_id, profile_id, method, amount_cents, status, proof_path,
      provider, proof_storage_path, external_reference
    ) values (
      v_enrollment.id, v_uid, 'pix', v_offer.price_cents, 'pendente', v_path,
      'pix_manual', v_path, v_enrollment.id::text
    )
    returning * into v_payment;
  else
    update public.payments
    set proof_path = v_path,
        proof_storage_path = v_path,
        amount_cents = v_offer.price_cents,
        updated_at = now()
    where id = v_payment.id
    returning * into v_payment;
  end if;

  update public.enrollments
  set status = 'pagamento_em_analise', updated_at = now()
  where id = v_enrollment.id
    and status in ('aguardando_pagamento', 'pagamento_em_analise', 'rascunho');

  return jsonb_build_object(
    'payment_id', v_payment.id,
    'status', v_payment.status,
    'amount_cents', v_payment.amount_cents
  );
end;
$$;

-- Só a service role aplica o resultado oficial do Mercado Pago.
create or replace function public.apply_mercadopago_payment(
  p_mp_payment_id text,
  p_external_reference text,
  p_status text,
  p_amount_cents integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_enrollment public.enrollments;
  v_offer public.offers;
  v_next public.payment_status;
begin
  if p_mp_payment_id is null or length(trim(p_mp_payment_id)) = 0 then
    raise exception 'Pagamento sem identificador';
  end if;

  select * into v_payment
  from public.payments p
  where p.mp_payment_id = p_mp_payment_id
     or (p.external_reference = p_external_reference and p.provider = 'mercadopago')
  order by case when p.mp_payment_id = p_mp_payment_id then 0 else 1 end, p.created_at desc
  limit 1;

  if v_payment.id is null then
    return jsonb_build_object('applied', false, 'reason', 'payment_not_found');
  end if;

  select * into v_enrollment from public.enrollments e where e.id = v_payment.enrollment_id;
  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;

  if v_payment.status in ('confirmado', 'estornado') then
    return jsonb_build_object('applied', false, 'reason', 'already_final', 'payment_id', v_payment.id);
  end if;
  if v_enrollment.status in ('cancelada', 'concluida') then
    return jsonb_build_object('applied', false, 'reason', 'enrollment_closed', 'payment_id', v_payment.id);
  end if;

  if p_status = 'approved' then
    if p_amount_cents is distinct from v_offer.price_cents or v_offer.price_cents <= 0 then
      insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
      values (null, 'mp_amount_mismatch', 'payments', v_payment.id::text,
        jsonb_build_object('expected', v_offer.price_cents, 'received', p_amount_cents, 'mp_payment_id', p_mp_payment_id));
      return jsonb_build_object('applied', false, 'reason', 'amount_mismatch');
    end if;
    v_next := 'confirmado';
  elsif p_status in ('rejected', 'cancelled') then
    v_next := 'recusado';
  elsif p_status = 'refunded' then
    v_next := 'estornado';
  else
    v_next := 'pendente';
  end if;

  update public.payments
  set status = v_next,
      mp_payment_id = p_mp_payment_id,
      amount_cents = v_offer.price_cents,
      confirmed_at = case when v_next = 'confirmado' then now() else confirmed_at end,
      updated_at = now()
  where id = v_payment.id
    and status not in ('confirmado', 'estornado');

  if v_next = 'confirmado' and v_enrollment.status not in ('ativa', 'concluida', 'cancelada') then
    update public.enrollments
    set status = 'ativa', updated_at = now()
    where id = v_enrollment.id;
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
  values (
    null,
    'mp_payment_' || v_next::text,
    'payments',
    v_payment.id::text,
    jsonb_build_object('mp_payment_id', p_mp_payment_id, 'mp_status', p_status, 'enrollment_id', v_enrollment.id)
  );

  return jsonb_build_object('applied', true, 'payment_id', v_payment.id, 'status', v_next);
end;
$$;

-- Aluno não cria nem altera pagamento direto. O valor sai sempre da oferta.
drop policy if exists payments_insert_own on public.payments;
revoke insert, update, delete on table public.payments from authenticated;
grant select on table public.payments to authenticated;
grant update on table public.payments to authenticated;

drop policy if exists payments_staff_update on public.payments;
create policy payments_staff_update on public.payments
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- Chave Pix não entra na leitura pública de site_settings.
revoke select on table public.site_settings from anon, authenticated;
grant select (
  id, brand_name, whatsapp_number, contact_email, city_uf, instagram_url,
  certifying_institution_name, cnpj, authorization_act, authorization_modality,
  authorization_consult_url, certificate_consult_url, ga_measurement_id, meta_pixel_id,
  whatsapp_default_message, cookie_banner_text, mercadopago_ready, updated_at
) on table public.site_settings to anon, authenticated;
grant update on table public.site_settings to authenticated;
grant select, insert, update, delete on table public.site_settings to service_role;

revoke all on function public.register_lead(text, text, text, text, text, text, text, text, text, text, text, text, text, text) from public;
revoke all on function public.start_enrollment(text, uuid, text, text, text, text, text, text, text) from public;
revoke all on function public.submit_pix_proof(uuid, text) from public;
revoke all on function public.apply_mercadopago_payment(text, text, text, integer) from public;
grant execute on function public.register_lead(text, text, text, text, text, text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.start_enrollment(text, uuid, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.submit_pix_proof(uuid, text) to authenticated;
grant execute on function public.apply_mercadopago_payment(text, text, text, integer) to service_role;

revoke all on function public.checkout_status(text) from public;
revoke all on function public.checkout_instructions(uuid) from public;
grant execute on function public.checkout_status(text) to anon, authenticated;
grant execute on function public.checkout_instructions(uuid) to authenticated;
