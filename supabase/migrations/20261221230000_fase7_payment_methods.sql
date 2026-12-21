-- Fase 7 — formas de pagamento gerenciáveis no admin.
-- Idempotente. Não altera as migrações das Fases 1 a 6.
-- Rode depois de 20261221220000_fase6_hardening.sql, somente no projeto novo jyxutxxdhmtphjdptkfd.
-- Não execute no projeto antigo.
-- Não grave access_token, api_key, secret_key, webhook_secret, client_secret nem service_role nesta tabela.
-- Segredos de API ficam só em Supabase Secrets.

-- ---------------------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------------------
create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  method_type text not null,
  provider_name text,
  description text,
  instructions text,
  button_label text,
  public_config jsonb not null default '{}'::jsonb,
  supports_installments boolean not null default false,
  max_installments integer,
  course_id uuid references public.courses (id) on delete restrict,
  is_active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_methods_course_id_idx
  on public.payment_methods (course_id, sort_order, created_at);
create index if not exists payment_methods_active_sort_idx
  on public.payment_methods (is_active, sort_order);

alter table public.payments
  add column if not exists payment_method_id uuid references public.payment_methods (id) on delete set null;

create index if not exists payments_payment_method_id_idx
  on public.payments (payment_method_id);

-- ---------------------------------------------------------------------------
-- Validação de configuração pública
-- ---------------------------------------------------------------------------
create or replace function private.jsonb_has_forbidden_secret_key(p_value jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
  v_child jsonb;
begin
  if p_value is null then
    return false;
  end if;
  if jsonb_typeof(p_value) = 'object' then
    for v_key, v_child in select key, value from jsonb_each(p_value)
    loop
      if lower(v_key) in (
        'access_token', 'secret', 'secret_key', 'api_key', 'private_key',
        'webhook_secret', 'client_secret', 'service_role',
        'mp_access_token', 'mp_webhook_secret'
      )
        or lower(v_key) like '%access_token%'
        or lower(v_key) like '%api_key%'
        or lower(v_key) like '%secret_key%'
        or lower(v_key) like '%webhook_secret%'
        or lower(v_key) like '%client_secret%'
        or lower(v_key) like '%private_key%'
        or lower(v_key) like '%service_role%'
      then
        return true;
      end if;
      if private.jsonb_has_forbidden_secret_key(v_child) then
        return true;
      end if;
    end loop;
  elsif jsonb_typeof(p_value) = 'array' then
    for v_child in select value from jsonb_array_elements(p_value)
    loop
      if private.jsonb_has_forbidden_secret_key(v_child) then
        return true;
      end if;
    end loop;
  end if;
  return false;
end;
$$;

create or replace function private.is_https_checkout_url(p_url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    length(trim(coalesce(p_url, ''))) between 12 and 500
    and trim(p_url) ~* '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?(/[^[:space:]]*)?$'
    and trim(p_url) !~* 'javascript:'
    and lower(trim(p_url)) not like 'http://%'
    and position('@' in trim(p_url)) = 0;
$$;

create or replace function private.payment_methods_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := left(trim(coalesce(new.name, '')), 80);
  new.provider_name := nullif(left(trim(coalesce(new.provider_name, '')), 80), '');
  new.description := nullif(left(trim(coalesce(new.description, '')), 500), '');
  new.instructions := nullif(left(trim(coalesce(new.instructions, '')), 2000), '');
  new.button_label := nullif(left(trim(coalesce(new.button_label, '')), 80), '');
  new.public_config := coalesce(new.public_config, '{}'::jsonb);
  new.updated_at := now();

  if length(new.name) < 2 then
    raise exception 'Informe o nome da forma de pagamento';
  end if;
  if new.method_type not in ('pix_manual', 'external_link', 'mercadopago_api', 'whatsapp_manual') then
    raise exception 'Tipo de forma de pagamento inválido';
  end if;
  if jsonb_typeof(new.public_config) <> 'object' then
    raise exception 'A configuração pública precisa ser um objeto';
  end if;
  if private.jsonb_has_forbidden_secret_key(new.public_config) then
    raise exception 'A configuração pública não pode conter chaves secretas';
  end if;
  if new.max_installments is not null and (new.max_installments < 1 or new.max_installments > 24) then
    raise exception 'O número de parcelas é só informativo e deve ficar entre 1 e 24';
  end if;
  if new.method_type = 'external_link'
     and not private.is_https_checkout_url(coalesce(new.public_config->>'checkout_url', '')) then
    raise exception 'O link de pagamento precisa começar com https://';
  end if;
  if new.method_type = 'pix_manual'
     and (
       length(trim(coalesce(new.public_config->>'pix_key', ''))) = 0
       or length(trim(coalesce(new.public_config->>'pix_recipient_name', ''))) = 0
     ) then
    raise exception 'Pix manual precisa da chave e do nome do recebedor';
  end if;
  if new.method_type = 'mercadopago_api'
     and coalesce(new.public_config->>'environment', '') not in ('test', 'production') then
    raise exception 'Informe o ambiente test ou production';
  end if;
  return new;
end;
$$;

drop trigger if exists payment_methods_guard on public.payment_methods;
create trigger payment_methods_guard
  before insert or update on public.payment_methods
  for each row execute function private.payment_methods_guard();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payment_methods_type_check') then
    alter table public.payment_methods
      add constraint payment_methods_type_check
      check (method_type in ('pix_manual', 'external_link', 'mercadopago_api', 'whatsapp_manual'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_methods_name_len') then
    alter table public.payment_methods
      add constraint payment_methods_name_len
      check (char_length(name) between 2 and 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_methods_public_config_object') then
    alter table public.payment_methods
      add constraint payment_methods_public_config_object
      check (jsonb_typeof(public_config) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_methods_public_config_no_secrets') then
    alter table public.payment_methods
      add constraint payment_methods_public_config_no_secrets
      check (not private.jsonb_has_forbidden_secret_key(public_config));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_methods_installments_check') then
    alter table public.payment_methods
      add constraint payment_methods_installments_check
      check (max_installments is null or max_installments between 1 and 24);
  end if;
end $$;

alter table public.payment_methods enable row level security;
alter table public.payment_methods force row level security;

drop policy if exists payment_methods_admin_select on public.payment_methods;
create policy payment_methods_admin_select on public.payment_methods
  for select to authenticated
  using (private.is_admin());

revoke all on table public.payment_methods from anon, authenticated;
grant select on table public.payment_methods to authenticated;
grant select, insert, update, delete on table public.payment_methods to service_role;

-- ---------------------------------------------------------------------------
-- Prontidão do checkout
-- ---------------------------------------------------------------------------
create or replace function private.payment_methods_configured()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.payment_methods);
$$;

create or replace function private.payment_method_is_ready(p_method public.payment_methods)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
begin
  select * into v_settings from public.site_settings s where s.id = 1;

  if p_method.method_type = 'pix_manual' then
    return length(trim(coalesce(p_method.public_config->>'pix_key', ''))) > 0
      and length(trim(coalesce(p_method.public_config->>'pix_recipient_name', ''))) > 0;
  end if;

  if p_method.method_type = 'external_link' then
    return private.is_https_checkout_url(coalesce(p_method.public_config->>'checkout_url', ''));
  end if;

  if p_method.method_type = 'mercadopago_api' then
    return coalesce(v_settings.mercadopago_ready, false)
      and coalesce(p_method.public_config->>'environment', '') in ('test', 'production');
  end if;

  if p_method.method_type = 'whatsapp_manual' then
    return length(trim(coalesce(v_settings.whatsapp_number, ''))) > 0;
  end if;

  return false;
end;
$$;

create or replace function private.course_has_ready_payment_method(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.payment_methods m
    where m.is_active
      and (m.course_id is null or m.course_id = p_course_id)
      and private.payment_method_is_ready(m)
  );
$$;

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

create or replace function private.sanitize_public_config(p_type text, p_config jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_config jsonb := coalesce(p_config, '{}'::jsonb);
  v_out jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(v_config) <> 'object' then
    raise exception 'A configuração pública precisa ser um objeto';
  end if;
  if private.jsonb_has_forbidden_secret_key(v_config) then
    raise exception 'A configuração pública não pode conter chaves secretas';
  end if;

  if p_type = 'pix_manual' then
    v_out := jsonb_build_object(
      'pix_key_type', left(trim(coalesce(v_config->>'pix_key_type', '')), 20),
      'pix_key', left(trim(coalesce(v_config->>'pix_key', '')), 120),
      'pix_recipient_name', left(trim(coalesce(v_config->>'pix_recipient_name', '')), 120),
      'pix_bank', left(trim(coalesce(v_config->>'pix_bank', '')), 80)
    );
  elsif p_type = 'external_link' then
    v_out := jsonb_build_object(
      'checkout_url', left(trim(coalesce(v_config->>'checkout_url', '')), 500)
    );
  elsif p_type = 'mercadopago_api' then
    v_out := jsonb_build_object(
      'environment', case when v_config->>'environment' = 'production' then 'production' else 'test' end,
      'readiness', coalesce((v_config->>'readiness')::boolean, false)
    );
  elsif p_type = 'whatsapp_manual' then
    v_out := jsonb_build_object(
      'custom_message', left(trim(coalesce(v_config->>'custom_message', '')), 500)
    );
  else
    raise exception 'Tipo de forma de pagamento inválido';
  end if;

  return v_out;
end;
$$;

create or replace function private.payment_method_public_row(p_method public.payment_methods, p_include_admin boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
  v_ready boolean := private.payment_method_is_ready(p_method);
  v_config jsonb := coalesce(p_method.public_config, '{}'::jsonb);
  v_status text;
begin
  select * into v_settings from public.site_settings s where s.id = 1;

  if p_method.method_type = 'whatsapp_manual' then
    v_config := v_config || jsonb_build_object('whatsapp_number', coalesce(v_settings.whatsapp_number, ''));
  end if;

  if not v_ready and p_method.method_type = 'mercadopago_api' then
    v_status := 'requer_configuracao';
  elsif p_method.is_active and v_ready then
    v_status := 'ativa';
  else
    v_status := 'pausada';
  end if;

  return jsonb_strip_nulls(jsonb_build_object(
    'id', p_method.id,
    'name', p_method.name,
    'method_type', p_method.method_type,
    'provider_name', p_method.provider_name,
    'description', p_method.description,
    'instructions', p_method.instructions,
    'button_label', p_method.button_label,
    'public_config', v_config,
    'supports_installments', p_method.supports_installments,
    'max_installments', p_method.max_installments,
    'course_id', p_method.course_id,
    'is_active', case when p_include_admin then p_method.is_active else null end,
    'sort_order', p_method.sort_order,
    'ready', v_ready,
    'status_badge', v_status,
    'created_at', case when p_include_admin then p_method.created_at else null end,
    'updated_at', case when p_include_admin then p_method.updated_at else null end
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- Checkout público
-- ---------------------------------------------------------------------------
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
  v_methods jsonb;
  v_pix boolean := false;
  v_card boolean := false;
begin
  select * into v_offer
  from public.offers o
  where o.slug = p_offer_slug and o.active = true;

  if v_offer.id is null then
    return jsonb_build_object('found', false, 'checkout_available', false, 'price_cents', 0);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  v_ready := private.payment_ready(v_offer);
  v_methods := public.get_checkout_payment_methods(v_offer.course_id)->'methods';

  select exists (
    select 1 from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) item
    where item->>'method_type' = 'pix_manual'
  ) into v_pix;
  select exists (
    select 1 from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) item
    where item->>'method_type' in ('mercadopago_api', 'external_link')
  ) into v_card;

  return jsonb_build_object(
    'found', true,
    'offer_slug', v_offer.slug,
    'price_cents', case when v_ready then v_offer.price_cents else 0 end,
    'currency', v_offer.currency,
    'pix_enabled', v_ready and v_pix,
    'card_enabled', v_ready and v_card,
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
  v_methods jsonb;
  v_pix jsonb;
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
    return jsonb_build_object('checkout_available', false, 'price_cents', 0, 'methods', '[]'::jsonb);
  end if;

  v_methods := public.get_checkout_payment_methods(v_enrollment.course_id)->'methods';
  select item into v_pix
  from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) item
  where item->>'method_type' = 'pix_manual'
  limit 1;

  select * into v_settings from public.site_settings s where s.id = 1;

  return jsonb_build_object(
    'checkout_available', true,
    'price_cents', v_offer.price_cents,
    'currency', v_offer.currency,
    'methods', coalesce(v_methods, '[]'::jsonb),
    'pix_enabled', v_pix is not null,
    'pix_key', coalesce(v_pix->'public_config'->>'pix_key', ''),
    'pix_recipient_name', coalesce(v_pix->'public_config'->>'pix_recipient_name', ''),
    'pix_holder_name', coalesce(v_pix->'public_config'->>'pix_recipient_name', ''),
    'mercadopago_ready', exists (
      select 1 from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) item
      where item->>'method_type' = 'mercadopago_api'
    ),
    'card_enabled', exists (
      select 1 from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) item
      where item->>'method_type' in ('mercadopago_api', 'external_link')
    ),
    'enrollment_status', v_enrollment.status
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
  v_method public.payment_methods;
  v_path text := trim(coalesce(p_proof_storage_path, ''));
  v_pix_ok boolean := false;
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;
  if private.current_app_role() <> 'aluno' then
    raise exception 'O comprovante é enviado com uma conta de aluno';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null or v_enrollment.profile_id <> v_uid then
    raise exception 'Sem permissão';
  end if;
  if v_enrollment.status in ('ativa', 'concluida', 'cancelada') then
    raise exception 'Esta matrícula não aceita novo comprovante';
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  if not private.payment_ready(v_offer) then
    raise exception 'Pix manual indisponível';
  end if;

  if private.payment_methods_configured() then
    select * into v_method
    from public.payment_methods m
    where m.method_type = 'pix_manual'
      and m.is_active
      and (m.course_id is null or m.course_id = v_enrollment.course_id)
      and private.payment_method_is_ready(m)
    order by m.sort_order, m.created_at
    limit 1;
    v_pix_ok := v_method.id is not null;
  else
    select * into v_settings from public.site_settings s where s.id = 1;
    v_pix_ok := length(trim(v_settings.pix_key)) > 0 and length(trim(v_settings.pix_recipient_name)) > 0;
  end if;

  if not v_pix_ok then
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
      provider, proof_storage_path, external_reference, payment_method_id
    ) values (
      v_enrollment.id, v_uid, 'pix', v_offer.price_cents, 'pendente', v_path,
      'pix_manual', v_path, v_enrollment.id::text, v_method.id
    )
    returning * into v_payment;
  else
    update public.payments
    set proof_path = v_path,
        proof_storage_path = v_path,
        amount_cents = v_offer.price_cents,
        payment_method_id = coalesce(v_method.id, payment_method_id),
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

create or replace function public.start_external_payment(
  p_enrollment_id uuid,
  p_payment_method_id uuid,
  p_proof_path text default null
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
  v_method public.payment_methods;
  v_payment public.payments;
  v_url text;
  v_path text := trim(coalesce(p_proof_path, ''));
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;
  if private.current_app_role() <> 'aluno' then
    raise exception 'O pagamento é iniciado com uma conta de aluno ativa';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null or v_enrollment.profile_id <> v_uid then
    raise exception 'Sem permissão';
  end if;
  if v_enrollment.status in ('ativa', 'concluida', 'cancelada') then
    raise exception 'Esta matrícula não aceita novo pagamento';
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  if v_offer.id is null or v_offer.price_cents <= 0 then
    raise exception 'Preço não configurado';
  end if;

  select * into v_method from public.payment_methods m where m.id = p_payment_method_id;
  if v_method.id is null
     or v_method.method_type <> 'external_link'
     or not v_method.is_active
     or not private.payment_method_is_ready(v_method)
     or (v_method.course_id is not null and v_method.course_id <> v_enrollment.course_id) then
    raise exception 'Forma de pagamento indisponível';
  end if;

  v_url := trim(coalesce(v_method.public_config->>'checkout_url', ''));
  if not private.is_https_checkout_url(v_url) then
    raise exception 'Link de pagamento inválido';
  end if;

  if v_path <> '' then
    if v_path !~ ('^' || v_uid::text || '/' || v_enrollment.id::text || '/[A-Za-z0-9._-]+$') then
      raise exception 'Caminho do comprovante inválido';
    end if;
    if v_path !~* '\.(pdf|jpg|jpeg|png|webp)$' then
      raise exception 'Tipo de comprovante inválido';
    end if;
  end if;

  select * into v_payment
  from public.payments p
  where p.enrollment_id = v_enrollment.id
    and p.provider = 'external_link'
    and p.payment_method_id = v_method.id
    and p.status = 'pendente'
  order by p.created_at desc
  limit 1;

  if v_payment.id is null then
    insert into public.payments (
      enrollment_id, profile_id, method, amount_cents, status, proof_path,
      provider, proof_storage_path, external_reference, payment_method_id
    ) values (
      v_enrollment.id, v_uid, 'cartao', v_offer.price_cents, 'pendente', coalesce(v_path, ''),
      'external_link', coalesce(v_path, ''), v_enrollment.id::text, v_method.id
    )
    returning * into v_payment;
  else
    update public.payments
    set amount_cents = v_offer.price_cents,
        proof_path = case when v_path <> '' then v_path else proof_path end,
        proof_storage_path = case when v_path <> '' then v_path else proof_storage_path end,
        updated_at = now()
    where id = v_payment.id
      and status = 'pendente'
    returning * into v_payment;
  end if;

  if v_path <> '' then
    update public.enrollments
    set status = 'pagamento_em_analise', updated_at = now()
    where id = v_enrollment.id
      and status in ('aguardando_pagamento', 'pagamento_em_analise', 'rascunho');
  end if;

  -- Abrir o link ou voltar dele nunca confirma o pagamento.
  return jsonb_build_object(
    'payment_id', v_payment.id,
    'status', 'pendente',
    'amount_cents', v_payment.amount_cents,
    'checkout_url', v_url
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_payment_methods()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;

  return jsonb_build_object(
    'methods', coalesce((
      select jsonb_agg(private.payment_method_public_row(m, true) order by m.sort_order, m.created_at)
      from public.payment_methods m
    ), '[]'::jsonb),
    'fallback_active', not private.payment_methods_configured(),
    'whatsapp_number', coalesce(v_settings.whatsapp_number, ''),
    'mercadopago_ready', coalesce(v_settings.mercadopago_ready, false),
    'legacy_pix_configured', length(trim(coalesce(v_settings.pix_key, ''))) > 0
      and length(trim(coalesce(v_settings.pix_recipient_name, ''))) > 0
  );
end;
$$;

create or replace function public.admin_save_payment_method(p_method jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_old public.payment_methods;
  v_row public.payment_methods;
  v_type text := trim(coalesce(p_method->>'method_type', ''));
  v_config jsonb;
  v_course uuid;
  v_active boolean;
  v_ready boolean;
  v_settings public.site_settings;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  if p_method is null or jsonb_typeof(p_method) <> 'object' then
    raise exception 'Dados inválidos';
  end if;
  if private.jsonb_has_forbidden_secret_key(p_method) then
    raise exception 'Não grave chaves secretas no banco';
  end if;

  v_config := private.sanitize_public_config(v_type, coalesce(p_method->'public_config', '{}'::jsonb));
  if nullif(trim(coalesce(p_method->>'course_id', '')), '') is not null then
    v_course := (p_method->>'course_id')::uuid;
    if not exists (select 1 from public.courses c where c.id = v_course) then
      raise exception 'Curso inválido';
    end if;
  end if;

  if v_type = 'whatsapp_manual' then
    select * into v_settings from public.site_settings s where s.id = 1;
    if length(trim(coalesce(v_settings.whatsapp_number, ''))) = 0 then
      raise exception 'Cadastre o WhatsApp em Configurações antes de usar este meio';
    end if;
  end if;

  v_active := coalesce((p_method->>'is_active')::boolean, false);

  if nullif(trim(coalesce(p_method->>'id', '')), '') is not null then
    v_id := (p_method->>'id')::uuid;
    select * into v_old from public.payment_methods m where m.id = v_id;
    if v_old.id is null then
      raise exception 'Forma de pagamento não encontrada';
    end if;

    update public.payment_methods
    set name = left(trim(coalesce(p_method->>'name', v_old.name)), 80),
        method_type = v_type,
        provider_name = nullif(left(trim(coalesce(p_method->>'provider_name', '')), 80), ''),
        description = nullif(left(trim(coalesce(p_method->>'description', '')), 500), ''),
        instructions = nullif(left(trim(coalesce(p_method->>'instructions', '')), 2000), ''),
        button_label = nullif(left(trim(coalesce(p_method->>'button_label', '')), 80), ''),
        public_config = v_config,
        supports_installments = coalesce((p_method->>'supports_installments')::boolean, false),
        max_installments = case
          when coalesce((p_method->>'supports_installments')::boolean, false)
            then nullif(p_method->>'max_installments', '')::integer
          else null
        end,
        course_id = v_course,
        is_active = v_active,
        sort_order = coalesce((p_method->>'sort_order')::integer, v_old.sort_order),
        updated_at = now()
    where id = v_id
    returning * into v_row;
  else
    insert into public.payment_methods (
      name, method_type, provider_name, description, instructions, button_label,
      public_config, supports_installments, max_installments, course_id, is_active, sort_order
    ) values (
      left(trim(coalesce(p_method->>'name', '')), 80),
      v_type,
      nullif(left(trim(coalesce(p_method->>'provider_name', '')), 80), ''),
      nullif(left(trim(coalesce(p_method->>'description', '')), 500), ''),
      nullif(left(trim(coalesce(p_method->>'instructions', '')), 2000), ''),
      nullif(left(trim(coalesce(p_method->>'button_label', '')), 80), ''),
      v_config,
      coalesce((p_method->>'supports_installments')::boolean, false),
      case
        when coalesce((p_method->>'supports_installments')::boolean, false)
          then nullif(p_method->>'max_installments', '')::integer
        else null
      end,
      v_course,
      v_active,
      coalesce((p_method->>'sort_order')::integer, (
        select coalesce(max(m.sort_order), 0) + 1 from public.payment_methods m
      ))
    )
    returning * into v_row;
  end if;

  v_ready := private.payment_method_is_ready(v_row);
  if v_row.is_active and not v_ready then
    update public.payment_methods
    set is_active = false, updated_at = now()
    where id = v_row.id
    returning * into v_row;
    if v_row.method_type = 'mercadopago_api' then
      raise exception 'Mercado Pago API só pode ficar ativa quando o servidor estiver pronto';
    end if;
    raise exception 'Esta forma de pagamento ainda precisa de configuração';
  end if;

  perform private.write_audit(
    case when v_old.id is null then 'payment_method_created' else 'payment_method_updated' end,
    'payment_methods',
    v_row.id::text,
    case when v_old.id is null then '{}'::jsonb else private.payment_method_public_row(v_old, true) end,
    private.payment_method_public_row(v_row, true)
  );

  return private.payment_method_public_row(v_row, true);
end;
$$;

create or replace function public.admin_toggle_payment_method(
  p_payment_method_id uuid,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.payment_methods;
  v_row public.payment_methods;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;

  select * into v_old from public.payment_methods m where m.id = p_payment_method_id;
  if v_old.id is null then
    raise exception 'Forma de pagamento não encontrada';
  end if;

  if coalesce(p_is_active, false) and not private.payment_method_is_ready(v_old) then
    if v_old.method_type = 'mercadopago_api' then
      raise exception 'Mercado Pago API só pode ficar ativa quando o servidor estiver pronto';
    end if;
    raise exception 'Esta forma de pagamento ainda precisa de configuração';
  end if;

  update public.payment_methods
  set is_active = coalesce(p_is_active, false), updated_at = now()
  where id = v_old.id
  returning * into v_row;

  perform private.write_audit(
    case when v_row.is_active then 'payment_method_activated' else 'payment_method_paused' end,
    'payment_methods',
    v_row.id::text,
    private.payment_method_public_row(v_old, true),
    private.payment_method_public_row(v_row, true)
  );

  return private.payment_method_public_row(v_row, true);
end;
$$;

create or replace function public.admin_delete_payment_method(p_payment_method_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.payment_methods;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;

  select * into v_old from public.payment_methods m where m.id = p_payment_method_id;
  if v_old.id is null then
    raise exception 'Forma de pagamento não encontrada';
  end if;

  delete from public.payment_methods where id = v_old.id;

  perform private.write_audit(
    'payment_method_deleted',
    'payment_methods',
    v_old.id::text,
    private.payment_method_public_row(v_old, true),
    '{}'::jsonb
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.review_manual_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_enrollment public.enrollments;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  select * into v_payment from public.payments p where p.id = p_payment_id;
  if v_payment.id is null then
    raise exception 'Pagamento não encontrado';
  end if;
  if v_payment.provider not in ('pix_manual', 'external_link') then
    raise exception 'Só Pix manual e link externo entram nesta fila';
  end if;

  if p_approve and v_payment.status = 'confirmado' then
    return jsonb_build_object('ok', true, 'status', 'confirmado', 'idempotent', true);
  end if;
  if not p_approve and v_payment.status = 'recusado' then
    return jsonb_build_object('ok', true, 'status', 'recusado', 'idempotent', true);
  end if;
  if v_payment.status <> 'pendente' then
    raise exception 'Este pagamento não está pendente';
  end if;
  if not p_approve and length(v_reason) < 3 then
    raise exception 'Informe o motivo da recusa';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = v_payment.enrollment_id;

  if p_approve then
    update public.payments
    set status = 'confirmado',
        confirmed_by = (select auth.uid()),
        confirmed_at = now(),
        rejection_reason = '',
        updated_at = now()
    where id = v_payment.id and status = 'pendente';

    if v_enrollment.status not in ('ativa', 'concluida', 'cancelada') then
      update public.enrollments
      set status = 'ativa', updated_at = now()
      where id = v_enrollment.id;
    end if;
  else
    update public.payments
    set status = 'recusado',
        rejection_reason = left(v_reason, 500),
        updated_at = now()
    where id = v_payment.id and status = 'pendente';

    if v_enrollment.status = 'pagamento_em_analise' then
      update public.enrollments
      set status = 'aguardando_pagamento', updated_at = now()
      where id = v_enrollment.id;
    end if;
  end if;

  perform private.write_audit(
    case
      when v_payment.provider = 'external_link' and p_approve then 'external_link_approved'
      when v_payment.provider = 'external_link' then 'external_link_rejected'
      when p_approve then 'pix_approved'
      else 'pix_rejected'
    end,
    'payments',
    v_payment.id::text,
    jsonb_build_object('status', v_payment.status, 'enrollment_status', v_enrollment.status, 'provider', v_payment.provider),
    jsonb_build_object('status', case when p_approve then 'confirmado' else 'recusado' end, 'reason', v_reason)
  );

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'confirmado' else 'recusado' end);
end;
$$;

create or replace function public.review_pix_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
begin
  select * into v_payment from public.payments p where p.id = p_payment_id;
  if v_payment.id is null then
    raise exception 'Pagamento não encontrado';
  end if;
  if v_payment.provider <> 'pix_manual' then
    raise exception 'Só Pix manual entra nesta fila';
  end if;
  return public.review_manual_payment(p_payment_id, p_approve, p_reason);
end;
$$;

revoke all on function private.jsonb_has_forbidden_secret_key(jsonb) from public;
revoke all on function private.is_https_checkout_url(text) from public;
revoke all on function private.payment_methods_configured() from public;
revoke all on function private.payment_method_is_ready(public.payment_methods) from public;
revoke all on function private.course_has_ready_payment_method(uuid) from public;
revoke all on function private.sanitize_public_config(text, jsonb) from public;
revoke all on function private.payment_method_public_row(public.payment_methods, boolean) from public;

revoke all on function public.get_checkout_payment_methods(uuid) from public;
revoke all on function public.start_external_payment(uuid, uuid, text) from public;
revoke all on function public.admin_list_payment_methods() from public;
revoke all on function public.admin_save_payment_method(jsonb) from public;
revoke all on function public.admin_toggle_payment_method(uuid, boolean) from public;
revoke all on function public.admin_delete_payment_method(uuid) from public;
revoke all on function public.review_manual_payment(uuid, boolean, text) from public;

grant execute on function public.get_checkout_payment_methods(uuid) to anon, authenticated;
grant execute on function public.start_external_payment(uuid, uuid, text) to authenticated;
grant execute on function public.admin_list_payment_methods() to authenticated;
grant execute on function public.admin_save_payment_method(jsonb) to authenticated;
grant execute on function public.admin_toggle_payment_method(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_payment_method(uuid) to authenticated;
grant execute on function public.review_manual_payment(uuid, boolean, text) to authenticated;
grant execute on function public.review_pix_payment(uuid, boolean, text) to authenticated;
grant execute on function public.checkout_status(text) to anon, authenticated;
grant execute on function public.checkout_instructions(uuid) to authenticated;
grant execute on function public.submit_pix_proof(uuid, text) to authenticated;
