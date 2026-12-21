-- Fase 1 — schema definitivo da plataforma Termine Seus Estudos.
-- Idempotente: pode ser executado de novo no SQL Editor sem apagar dados.
-- Não cria nem altera a tabela legada public.alunos.
-- Projeto antigo (tolcsfxneewrxjoyweap) NÃO deve receber este arquivo.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to postgres, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'atendente', 'aluno');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.course_stage as enum ('fundamental', 'medio');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.enrollment_status as enum (
    'rascunho',
    'aguardando_pagamento',
    'pagamento_em_analise',
    'ativa',
    'concluida',
    'cancelada',
    'reprovada'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_status as enum (
    'pendente',
    'em_analise',
    'confirmado',
    'recusado',
    'estornado'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_method as enum ('pix', 'cartao', 'whatsapp');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text not null default '',
  role public.app_role not null default 'aluno',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id smallint primary key default 1 check (id = 1),
  brand_name text not null default 'Termine Seus Estudos',
  whatsapp_number text not null default '',
  contact_email text not null default '',
  city_uf text not null default '',
  instagram_url text not null default '',
  certifying_institution_name text not null default '',
  cnpj text not null default '',
  authorization_act text not null default '',
  authorization_modality text not null default '',
  authorization_consult_url text not null default '',
  certificate_consult_url text not null default '',
  ga_measurement_id text not null default '',
  meta_pixel_id text not null default '',
  updated_at timestamptz not null default now()
);

-- Credenciais de cobrança e link da prova. Sem leitura pública.
create table if not exists public.payment_settings (
  id smallint primary key default 1 check (id = 1),
  pix_key text not null default '',
  pix_holder_name text not null default '',
  mercadopago_checkout_url text not null default '',
  exam_access_url text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  stage public.course_stage not null,
  title text not null,
  summary text not null default '',
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete restrict,
  slug text not null unique,
  title text not null,
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'BRL',
  pix_enabled boolean not null default false,
  card_enabled boolean not null default false,
  min_age integer not null default 18 check (min_age >= 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  sort_order integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null,
  content text not null default '',
  sort_order integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  stage_interest text not null default '',
  source text not null default 'formulario',
  page_path text not null default '',
  utm_source text not null default '',
  utm_medium text not null default '',
  utm_campaign text not null default '',
  utm_content text not null default '',
  utm_term text not null default '',
  consent boolean not null default false,
  consent_text text not null default '',
  created_at timestamptz not null default now(),
  constraint leads_consent_required check (consent = true),
  constraint leads_name_len check (char_length(full_name) between 3 and 80),
  constraint leads_phone_len check (char_length(phone) between 10 and 13)
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete restrict,
  course_id uuid not null references public.courses (id) on delete restrict,
  offer_id uuid not null references public.offers (id) on delete restrict,
  status public.enrollment_status not null default 'aguardando_pagamento',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, course_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete restrict,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  method public.payment_method not null,
  amount_cents integer not null check (amount_cents > 0),
  status public.payment_status not null default 'pendente',
  proof_path text not null default '',
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  enrollment_id uuid references public.enrollments (id) on delete set null,
  kind text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (profile_id, lesson_id)
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  question_count integer not null default 0 check (question_count >= 0),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  status text not null default 'liberada',
  score numeric,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  stage_label text not null default '',
  body text not null,
  photo_path text not null default '',
  authorized boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint testimonials_publish_requires_authorization check (published = false or authorized = true)
);

create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  lead_id uuid references public.leads (id) on delete set null,
  kind text not null,
  consent_text text not null,
  accepted_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------------
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists offers_course_id_idx on public.offers (course_id);
create index if not exists modules_course_id_idx on public.modules (course_id);
create index if not exists lessons_module_id_idx on public.lessons (module_id);
create index if not exists leads_created_at_idx on public.leads (created_at desc);
create index if not exists enrollments_profile_id_idx on public.enrollments (profile_id);
create index if not exists enrollments_status_idx on public.enrollments (status);
create index if not exists payments_enrollment_id_idx on public.payments (enrollment_id);
create index if not exists payments_profile_id_idx on public.payments (profile_id);
create index if not exists student_documents_profile_id_idx on public.student_documents (profile_id);
create index if not exists lesson_progress_profile_id_idx on public.lesson_progress (profile_id);
create index if not exists assessments_course_id_idx on public.assessments (course_id);
create index if not exists assessment_attempts_profile_id_idx on public.assessment_attempts (profile_id);
create index if not exists consents_lead_id_idx on public.consents (lead_id);
create index if not exists consents_profile_id_idx on public.consents (profile_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Funções auxiliares (schema private, SECURITY DEFINER, search_path vazio)
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid());
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() in ('admin', 'atendente'), false);
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = 'admin', false);
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'aluno'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function private.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Não é permitido alterar o identificador do perfil';
  end if;

  if new.role is distinct from old.role and not private.is_admin() then
    raise exception 'Não é permitido alterar o próprio papel';
  end if;

  if new.email is distinct from old.email and not private.is_admin() then
    raise exception 'Não é permitido alterar o e-mail por esta via';
  end if;

  return new;
end;
$$;

create or replace function private.record_lead_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.consents (lead_id, kind, consent_text)
  values (new.id, 'contato_whatsapp', new.consent_text);
  return new;
end;
$$;

create or replace function private.audit_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
    values (
      (select auth.uid()),
      'profile_role_changed',
      'profiles',
      new.id::text,
      jsonb_build_object('from', old.role, 'to', new.role)
    );
  end if;
  return new;
end;
$$;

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
    and (
      (p_offer.pix_enabled and exists (
        select 1 from public.payment_settings s
        where s.id = 1 and length(trim(s.pix_key)) > 0
      ))
      or
      (p_offer.card_enabled and exists (
        select 1 from public.payment_settings s
        where s.id = 1 and length(trim(s.mercadopago_checkout_url)) > 0
      ))
    );
$$;

-- API pública: diz se o checkout pode aparecer, sem devolver chave Pix nem link da prova.
create or replace function public.checkout_status(p_offer_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_offer public.offers;
  v_ready boolean;
begin
  select * into v_offer
  from public.offers o
  where o.slug = p_offer_slug and o.active = true;

  if v_offer.id is null then
    return jsonb_build_object('found', false, 'checkout_available', false, 'price_cents', 0);
  end if;

  v_ready := private.payment_ready(v_offer);

  return jsonb_build_object(
    'found', true,
    'offer_slug', v_offer.slug,
    'price_cents', v_offer.price_cents,
    'currency', v_offer.currency,
    'pix_enabled', v_offer.pix_enabled,
    'card_enabled', v_offer.card_enabled,
    'checkout_available', v_ready
  );
end;
$$;

-- Instruções de pagamento só para o dono da matrícula, e só se o checkout estiver liberado.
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
  v_pay public.payment_settings;
begin
  if (select auth.uid()) is null then
    raise exception 'Não autenticado';
  end if;

  select * into v_enrollment
  from public.enrollments e
  where e.id = p_enrollment_id;

  if v_enrollment.id is null then
    raise exception 'Matrícula não encontrada';
  end if;

  if v_enrollment.profile_id <> (select auth.uid()) and not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  if not private.payment_ready(v_offer) then
    return jsonb_build_object('checkout_available', false);
  end if;

  select * into v_pay from public.payment_settings s where s.id = 1;

  return jsonb_build_object(
    'checkout_available', true,
    'price_cents', v_offer.price_cents,
    'currency', v_offer.currency,
    'pix_enabled', v_offer.pix_enabled and length(trim(v_pay.pix_key)) > 0,
    'pix_key', case when v_offer.pix_enabled then v_pay.pix_key else '' end,
    'pix_holder_name', case when v_offer.pix_enabled then v_pay.pix_holder_name else '' end,
    'card_enabled', v_offer.card_enabled and length(trim(v_pay.mercadopago_checkout_url)) > 0,
    'mercadopago_checkout_url', case when v_offer.card_enabled then v_pay.mercadopago_checkout_url else '' end
  );
end;
$$;

-- Link da prova só depois de pagamento confirmado.
create or replace function public.exam_access(p_enrollment_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_url text;
  v_paid boolean;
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

  select exists (
    select 1 from public.payments p
    where p.enrollment_id = v_enrollment.id and p.status = 'confirmado'
  ) into v_paid;

  if not v_paid and v_enrollment.status not in ('ativa', 'concluida') then
    return jsonb_build_object('available', false);
  end if;

  select s.exam_access_url into v_url from public.payment_settings s where s.id = 1;
  return jsonb_build_object(
    'available', length(trim(coalesce(v_url, ''))) > 0,
    'exam_access_url', coalesce(v_url, '')
  );
end;
$$;

revoke all on function private.current_app_role() from public;
revoke all on function private.is_staff() from public;
revoke all on function private.is_admin() from public;
revoke all on function private.payment_ready(public.offers) from public;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_staff() to authenticated;
grant execute on function private.is_admin() to authenticated;

revoke all on function public.checkout_status(text) from public;
revoke all on function public.checkout_instructions(uuid) from public;
revoke all on function public.exam_access(uuid) from public;
grant execute on function public.checkout_status(text) to anon, authenticated;
grant execute on function public.checkout_instructions(uuid) to authenticated;
grant execute on function public.exam_access(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function private.protect_profile_privileges();

drop trigger if exists profiles_audit_role on public.profiles;
create trigger profiles_audit_role
  after update on public.profiles
  for each row execute function private.audit_profile_role();

drop trigger if exists leads_record_consent on public.leads;
create trigger leads_record_consent
  after insert on public.leads
  for each row execute function private.record_lead_consent();

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'site_settings', 'payment_settings', 'courses', 'offers',
    'modules', 'lessons', 'enrollments', 'payments', 'assessments',
    'assessment_attempts', 'testimonials'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()',
      t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.payment_settings enable row level security;
alter table public.courses enable row level security;
alter table public.offers enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.leads enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.student_documents enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.testimonials enable row level security;
alter table public.consents enable row level security;
alter table public.audit_logs enable row level security;

alter table public.profiles force row level security;
alter table public.site_settings force row level security;
alter table public.payment_settings force row level security;
alter table public.courses force row level security;
alter table public.offers force row level security;
alter table public.modules force row level security;
alter table public.lessons force row level security;
alter table public.leads force row level security;
alter table public.enrollments force row level security;
alter table public.payments force row level security;
alter table public.student_documents force row level security;
alter table public.lesson_progress force row level security;
alter table public.assessments force row level security;
alter table public.assessment_attempts force row level security;
alter table public.testimonials force row level security;
alter table public.consents force row level security;
alter table public.audit_logs force row level security;

-- profiles
drop policy if exists profiles_select_own_or_staff on public.profiles;
create policy profiles_select_own_or_staff on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or private.is_staff());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id or private.is_admin())
  with check ((select auth.uid()) = id or private.is_admin());

-- site_settings: leitura pública dos campos institucionais (podem estar vazios)
drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated
  using (id = 1);

drop policy if exists site_settings_admin_update on public.site_settings;
create policy site_settings_admin_update on public.site_settings
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin() and id = 1);

-- payment_settings: só equipe
drop policy if exists payment_settings_staff_select on public.payment_settings;
create policy payment_settings_staff_select on public.payment_settings
  for select to authenticated
  using (private.is_staff());

drop policy if exists payment_settings_admin_update on public.payment_settings;
create policy payment_settings_admin_update on public.payment_settings
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin() and id = 1);

-- courses / offers: catálogo publicado
drop policy if exists courses_public_read on public.courses;
create policy courses_public_read on public.courses
  for select to anon, authenticated
  using (published = true);

drop policy if exists courses_staff_read on public.courses;
create policy courses_staff_read on public.courses
  for select to authenticated
  using (private.is_staff());

drop policy if exists courses_staff_write on public.courses;
create policy courses_staff_write on public.courses
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers
  for select to anon, authenticated
  using (
    active = true and exists (
      select 1 from public.courses c where c.id = course_id and c.published = true
    )
  );

drop policy if exists offers_staff_read on public.offers;
create policy offers_staff_read on public.offers
  for select to authenticated
  using (private.is_staff());

drop policy if exists offers_staff_write on public.offers;
create policy offers_staff_write on public.offers
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- modules / lessons: aluno só vê publicado se tiver matrícula ativa no curso
drop policy if exists modules_read on public.modules;
create policy modules_read on public.modules
  for select to authenticated
  using (
    private.is_staff()
    or (
      published = true
      and exists (
        select 1 from public.enrollments e
        where e.course_id = modules.course_id
          and e.profile_id = (select auth.uid())
          and e.status in ('ativa', 'concluida')
      )
    )
  );

drop policy if exists modules_staff_write on public.modules;
create policy modules_staff_write on public.modules
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons
  for select to authenticated
  using (
    private.is_staff()
    or (
      published = true
      and exists (
        select 1
        from public.modules m
        join public.enrollments e on e.course_id = m.course_id
        where m.id = lessons.module_id
          and e.profile_id = (select auth.uid())
          and e.status in ('ativa', 'concluida')
      )
    )
  );

drop policy if exists lessons_staff_write on public.lessons;
create policy lessons_staff_write on public.lessons
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- leads: qualquer visitante insere; só equipe lê
drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads
  for insert to anon, authenticated
  with check (consent = true);

drop policy if exists leads_staff_select on public.leads;
create policy leads_staff_select on public.leads
  for select to authenticated
  using (private.is_staff());

drop policy if exists leads_staff_update on public.leads;
create policy leads_staff_update on public.leads
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- enrollments
drop policy if exists enrollments_select_own_or_staff on public.enrollments;
create policy enrollments_select_own_or_staff on public.enrollments
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists enrollments_insert_own on public.enrollments;
create policy enrollments_insert_own on public.enrollments
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and private.current_app_role() = 'aluno'
    and status = 'aguardando_pagamento'
    and exists (
      select 1
      from public.offers o
      join public.courses c on c.id = o.course_id
      where o.id = offer_id
        and o.course_id = enrollments.course_id
        and o.active = true
        and c.published = true
    )
  );

drop policy if exists enrollments_staff_update on public.enrollments;
create policy enrollments_staff_update on public.enrollments
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- payments
drop policy if exists payments_select_own_or_staff on public.payments;
create policy payments_select_own_or_staff on public.payments
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists payments_insert_own on public.payments;
create policy payments_insert_own on public.payments
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and amount_cents > 0
    and status = 'pendente'
    and confirmed_by is null
    and confirmed_at is null
    and exists (
      select 1 from public.enrollments e
      where e.id = enrollment_id and e.profile_id = (select auth.uid())
    )
  );

drop policy if exists payments_staff_update on public.payments;
create policy payments_staff_update on public.payments
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- documents
drop policy if exists student_documents_select on public.student_documents;
create policy student_documents_select on public.student_documents
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists student_documents_insert_own on public.student_documents;
create policy student_documents_insert_own on public.student_documents
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists student_documents_staff_delete on public.student_documents;
create policy student_documents_staff_delete on public.student_documents
  for delete to authenticated
  using (private.is_staff());

-- progress
drop policy if exists lesson_progress_select on public.lesson_progress;
create policy lesson_progress_select on public.lesson_progress
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists lesson_progress_insert_own on public.lesson_progress;
create policy lesson_progress_insert_own on public.lesson_progress
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists lesson_progress_update_own on public.lesson_progress;
create policy lesson_progress_update_own on public.lesson_progress
  for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

-- assessments
drop policy if exists assessments_read on public.assessments;
create policy assessments_read on public.assessments
  for select to authenticated
  using (
    private.is_staff()
    or (
      published = true
      and exists (
        select 1 from public.enrollments e
        where e.course_id = assessments.course_id
          and e.profile_id = (select auth.uid())
          and e.status in ('ativa', 'concluida')
      )
    )
  );

drop policy if exists assessments_staff_write on public.assessments;
create policy assessments_staff_write on public.assessments
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

drop policy if exists assessment_attempts_select on public.assessment_attempts;
create policy assessment_attempts_select on public.assessment_attempts
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists assessment_attempts_insert_own on public.assessment_attempts;
create policy assessment_attempts_insert_own on public.assessment_attempts
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

drop policy if exists assessment_attempts_staff_update on public.assessment_attempts;
create policy assessment_attempts_staff_update on public.assessment_attempts
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- testimonials: público só publicado e autorizado
drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated
  using (published = true and authorized = true);

drop policy if exists testimonials_staff_read on public.testimonials;
create policy testimonials_staff_read on public.testimonials
  for select to authenticated
  using (private.is_staff());

drop policy if exists testimonials_staff_write on public.testimonials;
create policy testimonials_staff_write on public.testimonials
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- consents
drop policy if exists consents_select on public.consents;
create policy consents_select on public.consents
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

drop policy if exists consents_insert_own on public.consents;
create policy consents_insert_own on public.consents
  for insert to authenticated
  with check (profile_id = (select auth.uid()));

-- audit_logs: só admin lê; ninguém do cliente insere (triggers usam definer)
drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs
  for select to authenticated
  using (private.is_admin());

-- ---------------------------------------------------------------------------
-- Grants explícitos (projetos novos não expõem tabela sozinhas)
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.site_settings from anon, authenticated;
revoke all on table public.payment_settings from anon, authenticated;
revoke all on table public.courses from anon, authenticated;
revoke all on table public.offers from anon, authenticated;
revoke all on table public.modules from anon, authenticated;
revoke all on table public.lessons from anon, authenticated;
revoke all on table public.leads from anon, authenticated;
revoke all on table public.enrollments from anon, authenticated;
revoke all on table public.payments from anon, authenticated;
revoke all on table public.student_documents from anon, authenticated;
revoke all on table public.lesson_progress from anon, authenticated;
revoke all on table public.assessments from anon, authenticated;
revoke all on table public.assessment_attempts from anon, authenticated;
revoke all on table public.testimonials from anon, authenticated;
revoke all on table public.consents from anon, authenticated;
revoke all on table public.audit_logs from anon, authenticated;

grant select on table public.site_settings to anon, authenticated;
grant update on table public.site_settings to authenticated;

grant select, update on table public.payment_settings to authenticated;

grant select on table public.courses to anon, authenticated;
grant insert, update, delete on table public.courses to authenticated;

grant select on table public.offers to anon, authenticated;
grant insert, update, delete on table public.offers to authenticated;

grant select on table public.testimonials to anon, authenticated;
grant insert, update, delete on table public.testimonials to authenticated;

grant insert on table public.leads to anon, authenticated;
grant select, update on table public.leads to authenticated;

grant select, update on table public.profiles to authenticated;

grant select, insert, update on table public.enrollments to authenticated;
grant select, insert, update on table public.payments to authenticated;
grant select, insert, delete on table public.student_documents to authenticated;
grant select, insert, update on table public.lesson_progress to authenticated;
grant select, insert, update, delete on table public.modules to authenticated;
grant select, insert, update, delete on table public.lessons to authenticated;
grant select, insert, update, delete on table public.assessments to authenticated;
grant select, insert, update on table public.assessment_attempts to authenticated;
grant select, insert on table public.consents to authenticated;
grant select on table public.audit_logs to authenticated;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.site_settings to service_role;
grant select, insert, update, delete on table public.payment_settings to service_role;
grant select, insert, update, delete on table public.courses to service_role;
grant select, insert, update, delete on table public.offers to service_role;
grant select, insert, update, delete on table public.modules to service_role;
grant select, insert, update, delete on table public.lessons to service_role;
grant select, insert, update, delete on table public.leads to service_role;
grant select, insert, update, delete on table public.enrollments to service_role;
grant select, insert, update, delete on table public.payments to service_role;
grant select, insert, update, delete on table public.student_documents to service_role;
grant select, insert, update, delete on table public.lesson_progress to service_role;
grant select, insert, update, delete on table public.assessments to service_role;
grant select, insert, update, delete on table public.assessment_attempts to service_role;
grant select, insert, update, delete on table public.testimonials to service_role;
grant select, insert, update, delete on table public.consents to service_role;
grant select, insert, update, delete on table public.audit_logs to service_role;

-- Aluno não atualiza role: o trigger bloqueia, e o grant de update fica nas colunas seguras.
revoke update on table public.profiles from authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;
grant update on table public.profiles to service_role;

-- Admin precisa atualizar role. O grant de coluna acima impede authenticated de mudar role,
-- inclusive admin. A promoção do primeiro admin é feita no SQL Editor (papel postgres).
-- Promoções seguintes de papel ficam para a Fase 2, via função admin SECURITY DEFINER.

-- ---------------------------------------------------------------------------
-- Storage privado
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('student-documents', 'student-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists student_documents_storage_insert on storage.objects;
create policy student_documents_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists student_documents_storage_select on storage.objects;
create policy student_documents_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'student-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_staff()
    )
  );

drop policy if exists student_documents_storage_update on storage.objects;
create policy student_documents_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists payment_proofs_storage_insert on storage.objects;
create policy payment_proofs_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists payment_proofs_storage_select on storage.objects;
create policy payment_proofs_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_staff()
    )
  );

drop policy if exists payment_proofs_storage_update on storage.objects;
create policy payment_proofs_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Seed seguro: sem preço, sem Pix, sem instituição fictícia
-- ---------------------------------------------------------------------------
insert into public.site_settings (id, brand_name)
values (1, 'Termine Seus Estudos')
on conflict (id) do nothing;

insert into public.payment_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.courses (slug, stage, title, summary, published, sort_order)
values
  (
    'ensino-fundamental',
    'fundamental',
    'Ensino Fundamental',
    'Orientação para conclusão do Ensino Fundamental. Valores e condições são informados no atendimento enquanto a oferta não estiver configurada.',
    true,
    1
  ),
  (
    'ensino-medio',
    'medio',
    'Ensino Médio',
    'Orientação para conclusão do Ensino Médio. O checkout só aparece quando houver preço e meio de pagamento configurados.',
    true,
    2
  )
on conflict (slug) do nothing;

insert into public.offers (course_id, slug, title, price_cents, pix_enabled, card_enabled, min_age, active)
select c.id, c.slug || '-oferta', c.title, 0, false, false, 18, true
from public.courses c
where c.slug in ('ensino-fundamental', 'ensino-medio')
on conflict (slug) do nothing;
