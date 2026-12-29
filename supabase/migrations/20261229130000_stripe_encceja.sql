-- Pagamento com a Stripe para o preparatório do Encceja.
-- Idempotente. Nasce DESLIGADO: curso não publicado e stripe_ready = false.
-- A Stripe só vale para cursos preparatórios (is_exam_prep), que não emitem certificado.
-- Chaves da Stripe ficam só em Supabase Secrets, nunca no banco.
begin;

alter table public.courses add column if not exists is_exam_prep boolean not null default false;
alter table public.site_settings add column if not exists stripe_ready boolean not null default false;
alter table public.payments
  add column if not exists stripe_session_id text,
  add column if not exists stripe_payment_intent_id text;

create unique index if not exists payments_stripe_session_id_key
  on public.payments (stripe_session_id) where stripe_session_id is not null;
-- Dois toques no botão não abrem duas cobranças.
create unique index if not exists payments_one_pending_stripe_key
  on public.payments (enrollment_id) where provider = 'stripe' and status = 'pendente';

create or replace function private.is_exam_prep(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.courses c where c.id = p_course_id and c.is_exam_prep);
$$;

create or replace function private.stripe_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.stripe_ready from public.site_settings s where s.id = 1), false);
$$;

revoke all on function private.is_exam_prep(uuid) from public;
revoke all on function private.stripe_ready() from public;

-- As duas funções abaixo são as da fase 7, com o desvio do curso preparatório.
create or replace function private.payment_ready(p_offer public.offers)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
begin
  if p_offer.id is null or not p_offer.active or p_offer.price_cents <= 0 then
    return false;
  end if;

  if private.is_exam_prep(p_offer.course_id) then
    return private.stripe_ready();
  end if;

  if private.payment_methods_configured() then
    return private.course_has_ready_payment_method(p_offer.course_id);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  return (
    (length(trim(coalesce(v_settings.pix_key, ''))) > 0 and length(trim(coalesce(v_settings.pix_recipient_name, ''))) > 0)
    or coalesce(v_settings.mercadopago_ready, false)
  );
end;
$$;

create or replace function public.get_checkout_payment_methods(p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
  v_methods jsonb := '[]'::jsonb;
  v_pix boolean;
begin
  if p_course_id is null then
    return jsonb_build_object('methods', '[]'::jsonb, 'fallback', false);
  end if;

  -- Curso preparatório: só a Stripe, que confirma o pagamento sozinha.
  if private.is_exam_prep(p_course_id) then
    if private.stripe_ready() then
      v_methods := jsonb_build_array(jsonb_build_object(
        'id', null,
        'name', 'Cartão ou Pix',
        'method_type', 'stripe_checkout',
        'provider_name', 'Stripe',
        'description', null,
        'instructions', 'Você paga na página segura da Stripe. A confirmação é automática.',
        'button_label', 'Pagar agora',
        'public_config', '{}'::jsonb,
        'supports_installments', false,
        'max_installments', null,
        'course_id', p_course_id,
        'sort_order', 0,
        'ready', true,
        'status_badge', 'ativa'
      ));
    end if;
    return jsonb_build_object('methods', v_methods, 'fallback', false);
  end if;

  if private.payment_methods_configured() then
    select coalesce(jsonb_agg(private.payment_method_public_row(m, false) order by m.sort_order, m.created_at), '[]'::jsonb)
      into v_methods
    from public.payment_methods m
    where m.is_active
      and (m.course_id is null or m.course_id = p_course_id)
      and private.payment_method_is_ready(m);

    return jsonb_build_object('methods', coalesce(v_methods, '[]'::jsonb), 'fallback', false);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  v_pix := length(trim(coalesce(v_settings.pix_key, ''))) > 0
    and length(trim(coalesce(v_settings.pix_recipient_name, ''))) > 0;

  if v_pix then
    v_methods := v_methods || jsonb_build_array(jsonb_build_object(
      'id', null,
      'name', 'Pix manual',
      'method_type', 'pix_manual',
      'provider_name', null,
      'description', 'Pagamento por Pix, com conferência da equipe.',
      'instructions', 'Pague o valor da oferta e envie o comprovante. A matrícula só é liberada depois da conferência.',
      'button_label', 'Já paguei, enviar comprovante',
      'public_config', jsonb_build_object(
        'pix_key', v_settings.pix_key,
        'pix_recipient_name', v_settings.pix_recipient_name
      ),
      'supports_installments', false,
      'max_installments', null,
      'course_id', null,
      'sort_order', 0,
      'ready', true,
      'status_badge', 'ativa',
      'fallback', true
    ));
  end if;

  if coalesce(v_settings.mercadopago_ready, false) then
    v_methods := v_methods || jsonb_build_array(jsonb_build_object(
      'id', null,
      'name', 'Mercado Pago',
      'method_type', 'mercadopago_api',
      'provider_name', 'Mercado Pago',
      'description', 'Checkout automático, quando o servidor estiver configurado.',
      'instructions', 'A confirmação oficial chega pelo Mercado Pago.',
      'button_label', 'Pagar com Mercado Pago',
      'public_config', jsonb_build_object('environment', 'production', 'readiness', true),
      'supports_installments', true,
      'max_installments', null,
      'course_id', null,
      'sort_order', 1,
      'ready', true,
      'status_badge', 'ativa',
      'fallback', true
    ));
  end if;

  return jsonb_build_object('methods', v_methods, 'fallback', true);
end;
$$;

-- Confere tudo e devolve o pagamento pendente da matrícula, criando se não houver.
create or replace function public.prepare_stripe_payment(p_enrollment_id uuid, p_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_course public.courses;
  v_offer public.offers;
  v_payment public.payments;
begin
  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id for update;
  if v_enrollment.id is null or v_enrollment.profile_id is distinct from p_profile_id then
    raise exception 'Sem permissão';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_profile_id and p.is_active and p.role = 'aluno') then
    raise exception 'Sem permissão';
  end if;
  if v_enrollment.status not in ('rascunho', 'aguardando_pagamento', 'pagamento_em_analise') then
    raise exception 'Esta matrícula não aceita novo pagamento';
  end if;

  select * into v_course from public.courses c where c.id = v_enrollment.course_id;
  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  if not v_course.is_exam_prep or not v_course.published or not private.payment_ready(v_offer) then
    raise exception 'Checkout indisponível';
  end if;

  select * into v_payment from public.payments p
  where p.enrollment_id = v_enrollment.id and p.provider = 'stripe' and p.status = 'pendente';

  if v_payment.id is null then
    insert into public.payments (enrollment_id, profile_id, method, amount_cents, status, provider, external_reference)
    values (v_enrollment.id, p_profile_id, 'cartao', v_offer.price_cents, 'pendente', 'stripe', '')
    returning * into v_payment;
  elsif v_payment.stripe_session_id is null and v_payment.amount_cents <> v_offer.price_cents then
    update public.payments set amount_cents = v_offer.price_cents, updated_at = now()
    where id = v_payment.id returning * into v_payment;
  end if;

  return jsonb_build_object(
    'payment_id', v_payment.id,
    'amount_cents', v_payment.amount_cents,
    'session_id', v_payment.stripe_session_id,
    'price_changed', v_payment.amount_cents <> v_offer.price_cents,
    'title', v_course.title,
    'description', v_course.summary,
    'slug', v_course.slug
  );
end;
$$;

-- Só o servidor chama, depois de consultar a Stripe. Aviso repetido ou atrasado não desfaz pagamento.
create or replace function public.apply_stripe_payment(
  p_payment_id uuid,
  p_session_id text,
  p_payment_intent_id text,
  p_result text,
  p_amount_cents integer,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_next public.payment_status;
begin
  select * into v_payment from public.payments p
  where p.id = p_payment_id and p.provider = 'stripe' for update;
  if v_payment.id is null then
    return jsonb_build_object('applied', false, 'reason', 'payment_not_found');
  end if;
  if (coalesce(p_session_id, '') <> '' and v_payment.stripe_session_id is not null and v_payment.stripe_session_id <> p_session_id)
     or (p_result = 'refunded' and v_payment.stripe_payment_intent_id is not null
         and v_payment.stripe_payment_intent_id is distinct from p_payment_intent_id) then
    return jsonb_build_object('applied', false, 'reason', 'reference_mismatch');
  end if;

  v_next := case p_result
    when 'paid' then 'confirmado'
    when 'refunded' then 'estornado'
    when 'failed' then 'recusado'
    when 'pending' then 'pendente'
  end;
  if v_next is null then
    raise exception 'Resultado desconhecido';
  end if;

  if v_next in ('confirmado', 'estornado')
     and (p_amount_cents is distinct from v_payment.amount_cents or lower(coalesce(p_currency, '')) <> 'brl') then
    insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
    values (null, 'stripe_amount_mismatch', 'payments', v_payment.id::text,
      jsonb_build_object('expected', v_payment.amount_cents, 'received', p_amount_cents, 'currency', p_currency));
    return jsonb_build_object('applied', false, 'reason', 'amount_mismatch');
  end if;

  if v_payment.status = 'estornado'
     or (v_payment.status = 'confirmado' and v_next <> 'estornado')
     or (v_payment.status = 'recusado' and v_next in ('pendente', 'recusado')) then
    return jsonb_build_object('applied', false, 'reason', 'already_final');
  end if;

  update public.payments
  set status = v_next,
      stripe_session_id = coalesce(stripe_session_id, nullif(p_session_id, '')),
      stripe_payment_intent_id = coalesce(nullif(p_payment_intent_id, ''), stripe_payment_intent_id),
      confirmed_at = case when v_next = 'confirmado' then now() else confirmed_at end,
      updated_at = now()
  where id = v_payment.id;

  -- Reembolso muda só o financeiro. O acesso do aluno é decisão da equipe.
  if v_next = 'confirmado' then
    update public.enrollments set status = 'ativa', updated_at = now()
    where id = v_payment.enrollment_id and status in ('rascunho', 'aguardando_pagamento', 'pagamento_em_analise');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
  values (null, 'stripe_payment_' || v_next::text, 'payments', v_payment.id::text,
    jsonb_build_object('session_id', p_session_id, 'payment_intent_id', p_payment_intent_id));
  return jsonb_build_object('applied', true, 'payment_id', v_payment.id, 'status', v_next);
end;
$$;

revoke all on function public.prepare_stripe_payment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.apply_stripe_payment(uuid, text, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.prepare_stripe_payment(uuid, uuid) to service_role;
grant execute on function public.apply_stripe_payment(uuid, text, text, text, integer, text) to service_role;

-- O certificado de quem passa no Encceja vem do governo: aqui não se anexa nenhum.
create or replace function private.block_prep_certificate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.enrollments e join public.courses c on c.id = e.course_id
    where e.id = new.enrollment_id and c.is_exam_prep
  ) then
    raise exception 'Curso preparatório não emite certificado';
  end if;
  return new;
end;
$$;
drop trigger if exists block_prep_certificate on public.certificate_files;
create trigger block_prep_certificate before insert or update on public.certificate_files
  for each row execute function private.block_prep_certificate();

insert into public.courses (slug, stage, title, summary, published, sort_order, is_exam_prep)
values (
  'preparatorio-encceja', 'medio', 'Preparatório para o Encceja',
  'Curso de preparação para o Encceja. Não inclui certificado: quem aplica a prova é o Inep.',
  false, 3, true
)
on conflict (slug) do nothing;

insert into public.offers (course_id, slug, title, price_cents, pix_enabled, card_enabled, min_age, active)
select c.id, 'preparatorio-encceja-oferta', c.title, 55000, false, true, 18, true
from public.courses c where c.slug = 'preparatorio-encceja'
on conflict (slug) do nothing;

commit;
