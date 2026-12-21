-- Fase 5 — painel admin, CRM, filas e auditoria.
-- Idempotente. Não altera as migrações das Fases 1 a 4.
-- Rode depois de 20261221200000_fase4_aluno.sql, no projeto novo.
-- Não execute no projeto antigo.

alter table public.profiles
  add column if not exists is_active boolean not null default true;

alter table public.leads
  add column if not exists status text not null default 'novo',
  add column if not exists assigned_to uuid references public.profiles (id) on delete set null,
  add column if not exists notes text not null default '',
  add column if not exists updated_at timestamptz not null default now();

alter table public.student_documents
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.payments
  add column if not exists rejection_reason text not null default '';

alter table public.courses
  add column if not exists is_published boolean not null default false;

alter table public.audit_logs
  add column if not exists before_state jsonb not null default '{}'::jsonb,
  add column if not exists after_state jsonb not null default '{}'::jsonb;

alter table public.site_settings
  add column if not exists site_name text not null default '',
  add column if not exists site_url text not null default '',
  add column if not exists certifying_institution_cnpj text not null default '',
  add column if not exists ga4_id text not null default '',
  add column if not exists cookie_banner_enabled boolean not null default true,
  add column if not exists presell_copy jsonb not null default '{}'::jsonb;

update public.courses
set is_published = published
where is_published is distinct from published;

update public.site_settings
set
  site_name = case when site_name = '' then brand_name else site_name end,
  certifying_institution_cnpj = case when certifying_institution_cnpj = '' then cnpj else certifying_institution_cnpj end,
  ga4_id = case when ga4_id = '' then ga_measurement_id else ga4_id end
where id = 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leads_status_check') then
    alter table public.leads
      add constraint leads_status_check
      check (status in ('novo', 'em_contato', 'qualificado', 'matriculado', 'perdido'));
  end if;
end $$;

create table if not exists public.lead_status_history (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  from_status text not null default '',
  to_status text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists lead_status_history_lead_id_idx
  on public.lead_status_history (lead_id, created_at desc);
create index if not exists leads_status_idx on public.leads (status);
create index if not exists leads_assigned_to_idx on public.leads (assigned_to);

alter table public.lead_status_history enable row level security;
alter table public.lead_status_history force row level security;

drop policy if exists lead_status_history_staff on public.lead_status_history;
create policy lead_status_history_staff on public.lead_status_history
  for select to authenticated
  using (private.is_staff());

revoke all on table public.lead_status_history from anon, authenticated;
grant select on table public.lead_status_history to authenticated;
grant select, insert, update, delete on table public.lead_status_history to service_role;

-- Conta inativa perde o papel de equipe e de admin nas policies.
create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true;
$$;

create or replace function private.sync_course_published()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.is_published := coalesce(new.is_published, false) or coalesce(new.published, false);
  elsif new.is_published is not distinct from old.is_published
        and new.published is distinct from old.published then
    new.is_published := new.published;
  end if;
  new.published := new.is_published;
  return new;
end;
$$;

drop trigger if exists courses_sync_published on public.courses;
create trigger courses_sync_published
  before insert or update on public.courses
  for each row execute function private.sync_course_published();

create or replace function private.sync_site_aliases()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.site_name is distinct from old.site_name and length(trim(new.site_name)) > 0 then
    new.brand_name := new.site_name;
  elsif new.brand_name is distinct from old.brand_name then
    new.site_name := new.brand_name;
  end if;
  if new.certifying_institution_cnpj is distinct from old.certifying_institution_cnpj then
    new.cnpj := new.certifying_institution_cnpj;
  elsif new.cnpj is distinct from old.cnpj then
    new.certifying_institution_cnpj := new.cnpj;
  end if;
  if new.ga4_id is distinct from old.ga4_id then
    new.ga_measurement_id := new.ga4_id;
  elsif new.ga_measurement_id is distinct from old.ga_measurement_id then
    new.ga4_id := new.ga_measurement_id;
  end if;
  return new;
end;
$$;

drop trigger if exists site_settings_sync_aliases on public.site_settings;
create trigger site_settings_sync_aliases
  before update on public.site_settings
  for each row execute function private.sync_site_aliases();

create or replace function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.is_active
     and (new.role is distinct from 'admin' or new.is_active = false)
     and (
       select count(*) from public.profiles p
       where p.role = 'admin' and p.is_active and p.id <> old.id
     ) = 0 then
    raise exception 'O último administrador ativo não pode ser rebaixado nem desativado';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_last_admin on public.profiles;
create trigger profiles_protect_last_admin
  before update on public.profiles
  for each row execute function private.protect_last_admin();

create or replace function private.protect_audit_logs()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registros de auditoria não podem ser alterados nem excluídos';
end;
$$;

drop trigger if exists audit_logs_immutable on public.audit_logs;
create trigger audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function private.protect_audit_logs();

revoke insert, update, delete on table public.audit_logs from anon, authenticated;
grant select on table public.audit_logs to authenticated;

-- Ofertas e preços ficam só com admin. Atendente continua lendo.
drop policy if exists offers_staff_write on public.offers;
create policy offers_staff_write on public.offers
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

grant select (
  site_name, site_url, certifying_institution_cnpj, ga4_id,
  cookie_banner_enabled, presell_copy
) on table public.site_settings to anon, authenticated;

create or replace function private.write_audit(
  p_action text,
  p_entity text,
  p_entity_id text,
  p_before jsonb,
  p_after jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, entity, entity_id, payload, before_state, after_state)
  values (
    (select auth.uid()),
    p_action,
    p_entity,
    p_entity_id,
    jsonb_build_object('before', coalesce(p_before, '{}'::jsonb), 'after', coalesce(p_after, '{}'::jsonb)),
    coalesce(p_before, '{}'::jsonb),
    coalesce(p_after, '{}'::jsonb)
  );
end;
$$;

create or replace function public.admin_dashboard(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := coalesce(p_from, '-infinity'::timestamptz);
  v_to timestamptz := coalesce(p_to, 'infinity'::timestamptz);
  v_leads integer;
  v_paid integer;
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  select count(*) into v_leads
  from public.leads l
  where l.created_at >= v_from and l.created_at < v_to;

  select count(distinct e.id) into v_paid
  from public.enrollments e
  join public.payments p on p.enrollment_id = e.id and p.status = 'confirmado'
  where e.created_at >= v_from and e.created_at < v_to;

  return jsonb_build_object(
    'leads', v_leads,
    'paid_enrollments', v_paid,
    'conversion_percent', case when v_leads = 0 then 0 else round((v_paid::numeric / v_leads) * 100, 1) end,
    'revenue_paid_cents', coalesce((
      select sum(p.amount_cents) from public.payments p
      where p.status = 'confirmado' and p.created_at >= v_from and p.created_at < v_to
    ), 0),
    'revenue_pending_cents', coalesce((
      select sum(p.amount_cents) from public.payments p
      where p.status in ('pendente', 'em_analise') and p.created_at >= v_from and p.created_at < v_to
    ), 0),
    'documents_pending', (
      select count(*) from public.student_documents d where d.status = 'pending'
    ),
    'pix_pending', (
      select count(*) from public.payments p
      where p.provider = 'pix_manual' and p.status = 'pendente'
    ),
    'students_active', (
      select count(*) from public.enrollments e where e.status = 'ativa'
    ),
    'utm_sources', coalesce((
      select jsonb_agg(jsonb_build_object('label', label, 'total', total) order by total desc)
      from (
        select coalesce(nullif(l.utm_source, ''), 'sem origem') as label, count(*) as total
        from public.leads l
        where l.created_at >= v_from and l.created_at < v_to
        group by 1
      ) s
    ), '[]'::jsonb),
    'utm_campaigns', coalesce((
      select jsonb_agg(jsonb_build_object('label', label, 'total', total) order by total desc)
      from (
        select coalesce(nullif(l.utm_campaign, ''), 'sem campanha') as label, count(*) as total
        from public.leads l
        where l.created_at >= v_from and l.created_at < v_to
        group by 1
      ) s
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_update_lead(
  p_lead_id uuid,
  p_status text,
  p_notes text,
  p_assigned_to uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads;
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;
  if p_status not in ('novo', 'em_contato', 'qualificado', 'matriculado', 'perdido') then
    raise exception 'Etapa inválida';
  end if;
  if p_assigned_to is not null and not exists (
    select 1 from public.profiles p
    where p.id = p_assigned_to and p.role in ('admin', 'atendente') and p.is_active
  ) then
    raise exception 'Atendente inválido';
  end if;

  select * into v_lead from public.leads l where l.id = p_lead_id;
  if v_lead.id is null then
    raise exception 'Lead não encontrado';
  end if;

  update public.leads
  set status = p_status,
      notes = left(coalesce(p_notes, ''), 4000),
      assigned_to = p_assigned_to,
      updated_at = now()
  where id = p_lead_id;

  if v_lead.status is distinct from p_status then
    insert into public.lead_status_history (lead_id, from_status, to_status, actor_id)
    values (p_lead_id, v_lead.status, p_status, (select auth.uid()));
  end if;

  perform private.write_audit(
    'lead_updated',
    'leads',
    p_lead_id::text,
    jsonb_build_object('status', v_lead.status, 'assigned_to', v_lead.assigned_to),
    jsonb_build_object('status', p_status, 'assigned_to', p_assigned_to)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_list_enrollments()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  return coalesce((
    select jsonb_agg(item order by item->>'created_at' desc)
    from (
      select jsonb_build_object(
        'id', e.id,
        'status', e.status,
        'exam_url_override', e.exam_url_override,
        'certificate_status', e.certificate_status,
        'certificate_code', e.certificate_code,
        'certificate_url', e.certificate_url,
        'progress_percent', e.progress_percent,
        'created_at', e.created_at,
        'course_title', c.title,
        'course_id', e.course_id,
        'student_name', pr.full_name,
        'student_email', pr.email,
        'paid', private.enrollment_paid(e.id),
        'docs_approved', private.required_docs_approved(e.profile_id),
        'exam_ready', e.status in ('ativa', 'concluida')
          and private.enrollment_paid(e.id)
          and private.required_docs_approved(e.profile_id)
      ) as item
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      join public.profiles pr on pr.id = e.profile_id
    ) rows
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_update_enrollment(
  p_enrollment_id uuid,
  p_status text,
  p_exam_url_override text,
  p_certificate_status text,
  p_certificate_code text,
  p_certificate_url text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.enrollments;
  v_exam text := trim(coalesce(p_exam_url_override, ''));
  v_cert text := trim(coalesce(p_certificate_url, ''));
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;
  if p_status not in ('rascunho', 'aguardando_pagamento', 'pagamento_em_analise', 'ativa', 'concluida', 'cancelada', 'reprovada') then
    raise exception 'Status inválido';
  end if;
  if v_exam <> '' and v_exam !~* '^https?://' then
    raise exception 'Link da prova inválido';
  end if;
  if v_cert <> '' and v_cert !~* '^https?://' then
    raise exception 'Link do certificado inválido';
  end if;

  select * into v_old from public.enrollments e where e.id = p_enrollment_id;
  if v_old.id is null then
    raise exception 'Matrícula não encontrada';
  end if;

  update public.enrollments
  set status = p_status::public.enrollment_status,
      exam_url_override = v_exam,
      certificate_status = left(coalesce(p_certificate_status, 'not_started'), 40),
      certificate_code = left(coalesce(p_certificate_code, ''), 80),
      certificate_url = v_cert,
      updated_at = now()
  where id = p_enrollment_id;

  perform private.write_audit(
    'enrollment_updated',
    'enrollments',
    p_enrollment_id::text,
    jsonb_build_object(
      'status', v_old.status,
      'exam_url_override', v_old.exam_url_override,
      'certificate_status', v_old.certificate_status,
      'certificate_code', v_old.certificate_code,
      'certificate_url', v_old.certificate_url
    ),
    jsonb_build_object(
      'status', p_status,
      'exam_url_override', v_exam,
      'certificate_status', p_certificate_status,
      'certificate_code', p_certificate_code,
      'certificate_url', v_cert
    )
  );

  return jsonb_build_object('ok', true);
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
  if v_payment.provider <> 'pix_manual' then
    raise exception 'Só Pix manual entra nesta fila';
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
    case when p_approve then 'pix_approved' else 'pix_rejected' end,
    'payments',
    v_payment.id::text,
    jsonb_build_object('status', v_payment.status, 'enrollment_status', v_enrollment.status),
    jsonb_build_object('status', case when p_approve then 'confirmado' else 'recusado' end, 'reason', v_reason)
  );

  return jsonb_build_object('ok', true, 'status', case when p_approve then 'confirmado' else 'recusado' end);
end;
$$;

create or replace function public.review_student_document(
  p_document_id uuid,
  p_approve boolean,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.student_documents;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;

  select * into v_doc from public.student_documents d where d.id = p_document_id;
  if v_doc.id is null then
    raise exception 'Documento não encontrado';
  end if;
  if not p_approve and length(v_reason) < 3 then
    raise exception 'Informe o motivo da recusa';
  end if;

  update public.student_documents
  set status = case when p_approve then 'approved' else 'rejected' end,
      rejection_reason = case when p_approve then '' else left(v_reason, 500) end,
      reviewed_by = (select auth.uid()),
      reviewed_at = now(),
      updated_at = now()
  where id = v_doc.id;

  perform private.write_audit(
    case when p_approve then 'document_approved' else 'document_rejected' end,
    'student_documents',
    v_doc.id::text,
    jsonb_build_object('status', v_doc.status),
    jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'reason', v_reason)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_get_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row public.site_settings;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  select * into v_row from public.site_settings s where s.id = 1;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.admin_save_settings(p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.site_settings;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  select * into v_old from public.site_settings s where s.id = 1;

  update public.site_settings set
    site_name = left(coalesce(p_settings->>'site_name', site_name), 120),
    brand_name = left(coalesce(p_settings->>'site_name', brand_name), 120),
    site_url = left(coalesce(p_settings->>'site_url', site_url), 200),
    whatsapp_number = left(regexp_replace(coalesce(p_settings->>'whatsapp_number', whatsapp_number), '\D', '', 'g'), 15),
    whatsapp_default_message = left(coalesce(p_settings->>'whatsapp_default_message', whatsapp_default_message), 500),
    certifying_institution_name = left(coalesce(p_settings->>'certifying_institution_name', certifying_institution_name), 160),
    certifying_institution_cnpj = left(coalesce(p_settings->>'certifying_institution_cnpj', certifying_institution_cnpj), 20),
    cnpj = left(coalesce(p_settings->>'certifying_institution_cnpj', cnpj), 20),
    authorization_act = left(coalesce(p_settings->>'authorization_act', authorization_act), 160),
    authorization_modality = left(coalesce(p_settings->>'authorization_modality', authorization_modality), 160),
    pix_key = left(coalesce(p_settings->>'pix_key', pix_key), 120),
    pix_recipient_name = left(coalesce(p_settings->>'pix_recipient_name', pix_recipient_name), 120),
    default_exam_url = left(coalesce(p_settings->>'default_exam_url', default_exam_url), 300),
    ga4_id = left(coalesce(p_settings->>'ga4_id', ga4_id), 40),
    ga_measurement_id = left(coalesce(p_settings->>'ga4_id', ga_measurement_id), 40),
    meta_pixel_id = left(coalesce(p_settings->>'meta_pixel_id', meta_pixel_id), 40),
    cookie_banner_enabled = coalesce((p_settings->>'cookie_banner_enabled')::boolean, cookie_banner_enabled),
    cookie_banner_text = left(coalesce(p_settings->>'cookie_banner_text', cookie_banner_text), 500),
    presell_copy = coalesce(p_settings->'presell_copy', presell_copy),
    mercadopago_ready = coalesce((p_settings->>'mercadopago_ready')::boolean, mercadopago_ready),
    updated_at = now()
  where id = 1;

  perform private.write_audit(
    'settings_updated',
    'site_settings',
    '1',
    jsonb_build_object('whatsapp_number', v_old.whatsapp_number, 'pix_key_set', length(trim(v_old.pix_key)) > 0),
    jsonb_build_object('whatsapp_number', p_settings->>'whatsapp_number', 'pix_key_set', length(trim(coalesce(p_settings->>'pix_key', ''))) > 0)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_offer_exam_urls()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', o.id, 'default_exam_url', o.default_exam_url))
    from public.offers o
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_set_offer_exam_url(p_offer_id uuid, p_url text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := trim(coalesce(p_url, ''));
  v_old text;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  if v_url <> '' and v_url !~* '^https?://' then
    raise exception 'Link da prova inválido';
  end if;
  select default_exam_url into v_old from public.offers where id = p_offer_id;
  update public.offers set default_exam_url = v_url, updated_at = now() where id = p_offer_id;
  perform private.write_audit(
    'offer_exam_url_updated',
    'offers',
    p_offer_id::text,
    jsonb_build_object('default_exam_url', v_old),
    jsonb_build_object('default_exam_url', v_url)
  );
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_set_profile_access(
  p_profile_id uuid,
  p_role text,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.profiles;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  if p_role not in ('aluno', 'atendente', 'admin') then
    raise exception 'Papel inválido';
  end if;

  select * into v_old from public.profiles p where p.id = p_profile_id;
  if v_old.id is null then
    raise exception 'Perfil não encontrado';
  end if;

  update public.profiles
  set role = p_role::public.app_role,
      is_active = coalesce(p_is_active, true),
      updated_at = now()
  where id = p_profile_id;

  perform private.write_audit(
    'profile_access_changed',
    'profiles',
    p_profile_id::text,
    jsonb_build_object('role', v_old.role, 'is_active', v_old.is_active),
    jsonb_build_object('role', p_role, 'is_active', p_is_active)
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function private.write_audit(text, text, text, jsonb, jsonb) from public;
revoke all on function public.admin_dashboard(timestamptz, timestamptz) from public;
revoke all on function public.admin_update_lead(uuid, text, text, uuid) from public;
revoke all on function public.admin_list_enrollments() from public;
revoke all on function public.admin_update_enrollment(uuid, text, text, text, text, text) from public;
revoke all on function public.review_pix_payment(uuid, boolean, text) from public;
revoke all on function public.review_student_document(uuid, boolean, text) from public;
revoke all on function public.admin_get_settings() from public;
revoke all on function public.admin_save_settings(jsonb) from public;
revoke all on function public.admin_offer_exam_urls() from public;
revoke all on function public.admin_set_offer_exam_url(uuid, text) from public;
revoke all on function public.admin_set_profile_access(uuid, text, boolean) from public;

grant execute on function public.admin_dashboard(timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_update_lead(uuid, text, text, uuid) to authenticated;
grant execute on function public.admin_list_enrollments() to authenticated;
grant execute on function public.admin_update_enrollment(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.review_pix_payment(uuid, boolean, text) to authenticated;
grant execute on function public.review_student_document(uuid, boolean, text) to authenticated;
grant execute on function public.admin_get_settings() to authenticated;
grant execute on function public.admin_save_settings(jsonb) to authenticated;
grant execute on function public.admin_offer_exam_urls() to authenticated;
grant execute on function public.admin_set_offer_exam_url(uuid, text) to authenticated;
grant execute on function public.admin_set_profile_access(uuid, text, boolean) to authenticated;
