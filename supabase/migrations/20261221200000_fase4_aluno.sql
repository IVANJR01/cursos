-- Fase 4 — área do aluno, progresso, documentos, simulados e prova.
-- Idempotente. Não altera as migrações das Fases 1, 2 e 3.
-- Rode depois de 20261221180000_fase3_checkout.sql, no projeto novo.
-- Não execute no projeto antigo.
--
-- Status exibidos na área do aluno e o valor gravado:
--   awaiting_payment = aguardando_pagamento ou pagamento_em_analise
--   active           = ativa
--   docs_pending     = ativa, com documento obrigatório ainda não enviado
--   docs_review      = ativa, com documento enviado e ainda não aprovado
--   exam_ready       = ativa, pagamento confirmado e documentos obrigatórios aprovados
--   completed        = concluida
--   cancelled        = cancelada

alter table public.lessons
  add column if not exists content_kind text not null default 'text',
  add column if not exists content_url text not null default '';

alter table public.enrollments
  add column if not exists progress_percent integer not null default 0,
  add column if not exists exam_url_override text not null default '',
  add column if not exists certificate_status text not null default 'not_started',
  add column if not exists certificate_code text not null default '',
  add column if not exists certificate_url text not null default '';

alter table public.offers
  add column if not exists default_exam_url text not null default '';

alter table public.site_settings
  add column if not exists default_exam_url text not null default '';

alter table public.student_documents
  add column if not exists status text not null default 'pending',
  add column if not exists rejection_reason text not null default '',
  add column if not exists updated_at timestamptz not null default now();

alter table public.assessment_attempts
  add column if not exists answers jsonb not null default '{}'::jsonb;

create table if not exists public.assessment_questions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  correct_index integer not null check (correct_index >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists assessment_questions_assessment_id_idx
  on public.assessment_questions (assessment_id, sort_order);

create unique index if not exists student_documents_profile_kind_uidx
  on public.student_documents (profile_id, kind);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'lessons_content_kind_check'
  ) then
    alter table public.lessons
      add constraint lessons_content_kind_check
      check (content_kind in ('text', 'video', 'pdf', 'link'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'enrollments_progress_percent_check'
  ) then
    alter table public.enrollments
      add constraint enrollments_progress_percent_check
      check (progress_percent between 0 and 100);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'student_documents_status_check'
  ) then
    alter table public.student_documents
      add constraint student_documents_status_check
      check (status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

-- O link da prova não pode sair por select direto. Só a RPC exam_access devolve o endereço.
revoke select on table public.offers from anon, authenticated;
grant select (
  id, course_id, slug, title, price_cents, currency, pix_enabled, card_enabled,
  min_age, active, created_at, updated_at
) on table public.offers to anon, authenticated;

revoke select on table public.enrollments from authenticated;
grant select (
  id, profile_id, course_id, offer_id, status, notes, created_at, updated_at,
  lead_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid,
  progress_percent, certificate_status, certificate_code, certificate_url
) on table public.enrollments to authenticated;

revoke select (default_exam_url) on table public.site_settings from anon, authenticated;

alter table public.assessment_questions enable row level security;
alter table public.assessment_questions force row level security;

drop policy if exists assessment_questions_staff on public.assessment_questions;
create policy assessment_questions_staff on public.assessment_questions
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

revoke all on table public.assessment_questions from anon, authenticated;
grant select, insert, update, delete on table public.assessment_questions to authenticated;
grant select, insert, update, delete on table public.assessment_questions to service_role;

-- Aluno não altera status, certificado, link da prova nem o percentual.
create or replace function private.protect_enrollment_student_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_staff() then
    return new;
  end if;
  if new.status is distinct from old.status
     or new.exam_url_override is distinct from old.exam_url_override
     or new.certificate_status is distinct from old.certificate_status
     or new.certificate_code is distinct from old.certificate_code
     or new.certificate_url is distinct from old.certificate_url
     or new.profile_id is distinct from old.profile_id
     or new.course_id is distinct from old.course_id
     or new.offer_id is distinct from old.offer_id then
    raise exception 'Estes campos da matrícula só a equipe altera';
  end if;
  return new;
end;
$$;

drop trigger if exists enrollments_protect_student_fields on public.enrollments;
create trigger enrollments_protect_student_fields
  before update on public.enrollments
  for each row execute function private.protect_enrollment_student_fields();

create or replace function private.protect_document_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and not private.is_staff() then
    new.status := 'pending';
    new.rejection_reason := '';
  end if;
  if tg_op = 'UPDATE' and not private.is_staff() then
    if old.status = 'approved' then
      raise exception 'Documento aprovado não pode ser alterado pelo aluno';
    end if;
    new.status := 'pending';
    new.rejection_reason := '';
    new.profile_id := old.profile_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists student_documents_protect_review on public.student_documents;
create trigger student_documents_protect_review
  before insert or update on public.student_documents
  for each row execute function private.protect_document_review();

create or replace function private.recalc_enrollment_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
  v_course uuid;
  v_total integer;
  v_done integer;
begin
  v_profile := coalesce(new.profile_id, old.profile_id);
  select m.course_id into v_course
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where l.id = coalesce(new.lesson_id, old.lesson_id);

  select count(*) into v_total
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = v_course and m.published and l.published;

  select count(*) into v_done
  from public.lesson_progress p
  join public.lessons l on l.id = p.lesson_id
  join public.modules m on m.id = l.module_id
  where p.profile_id = v_profile
    and m.course_id = v_course
    and m.published
    and l.published;

  update public.enrollments
  set progress_percent = case when v_total = 0 then 0 else round((v_done::numeric / v_total) * 100) end,
      updated_at = now()
  where profile_id = v_profile and course_id = v_course;

  return coalesce(new, old);
end;
$$;

drop trigger if exists lesson_progress_recalc on public.lesson_progress;
create trigger lesson_progress_recalc
  after insert or update or delete on public.lesson_progress
  for each row execute function private.recalc_enrollment_progress();

-- Conteúdo liberado depois do pagamento confirmado, inclusive com documentos pendentes.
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
          and m.published = true
          and e.profile_id = (select auth.uid())
          and e.status in ('ativa', 'concluida')
      )
    )
  );

drop policy if exists lesson_progress_insert_own on public.lesson_progress;
create policy lesson_progress_insert_own on public.lesson_progress
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1
      from public.lessons l
      join public.modules m on m.id = l.module_id
      join public.enrollments e on e.course_id = m.course_id
      where l.id = lesson_id
        and l.published
        and m.published
        and e.profile_id = (select auth.uid())
        and e.status in ('ativa', 'concluida')
    )
  );

drop policy if exists lesson_progress_delete_own on public.lesson_progress;
create policy lesson_progress_delete_own on public.lesson_progress
  for delete to authenticated
  using (profile_id = (select auth.uid()));

grant delete on table public.lesson_progress to authenticated;

drop policy if exists student_documents_insert_own on public.student_documents;
create policy student_documents_insert_own on public.student_documents
  for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and status = 'pending'
    and kind in ('rg_front', 'rg_back', 'cpf', 'address_proof', 'school_transcript', 'other')
    and storage_path like ((select auth.uid())::text || '/%')
  );

drop policy if exists student_documents_update_own on public.student_documents;
create policy student_documents_update_own on public.student_documents
  for update to authenticated
  using (profile_id = (select auth.uid()) and status in ('pending', 'rejected'))
  with check (profile_id = (select auth.uid()) and status = 'pending');

grant update on table public.student_documents to authenticated;

drop policy if exists student_documents_staff_update on public.student_documents;
create policy student_documents_staff_update on public.student_documents
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- Tentativa só nasce e é corrigida pelas funções abaixo.
revoke insert, update on table public.assessment_attempts from authenticated;

create or replace function public.student_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Não autenticado';
  end if;

  return coalesce((
    select jsonb_agg(item order by item->>'created_at' desc)
    from (
      select jsonb_build_object(
        'enrollment_id', e.id,
        'course_title', c.title,
        'course_slug', c.slug,
        'status', e.status,
        'display_status', case
          when e.status = 'cancelada' then 'cancelled'
          when e.status = 'concluida' then 'completed'
          when e.status in ('aguardando_pagamento', 'pagamento_em_analise', 'rascunho') then 'awaiting_payment'
          when e.status = 'ativa' and not private.required_docs_approved(e.profile_id) and private.required_docs_missing(e.profile_id) then 'docs_pending'
          when e.status = 'ativa' and not private.required_docs_approved(e.profile_id) then 'docs_review'
          when e.status = 'ativa' and private.enrollment_paid(e.id) and private.required_docs_approved(e.profile_id) then 'exam_ready'
          else 'active'
        end,
        'progress_percent', e.progress_percent,
        'paid', private.enrollment_paid(e.id),
        'docs_missing', private.required_docs_missing(e.profile_id),
        'docs_approved', private.required_docs_approved(e.profile_id),
        'created_at', e.created_at
      ) as item
      from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.profile_id = v_uid
    ) rows
  ), '[]'::jsonb);
end;
$$;

create or replace function private.enrollment_paid(p_enrollment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.payments p
    where p.enrollment_id = p_enrollment_id and p.status = 'confirmado'
  );
$$;

create or replace function private.required_docs_missing(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(array['rg_front', 'rg_back', 'cpf', 'address_proof', 'school_transcript']) as req(kind)
    where not exists (
      select 1 from public.student_documents d
      where d.profile_id = p_profile_id and d.kind = req.kind
    )
  );
$$;

create or replace function private.required_docs_approved(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from unnest(array['rg_front', 'rg_back', 'cpf', 'address_proof', 'school_transcript']) as req(kind)
    where not exists (
      select 1 from public.student_documents d
      where d.profile_id = p_profile_id
        and d.kind = req.kind
        and d.status = 'approved'
    )
  );
$$;

create or replace function public.assessment_paper(p_assessment_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_assessment public.assessments;
begin
  if v_uid is null then raise exception 'Não autenticado'; end if;
  select * into v_assessment from public.assessments a where a.id = p_assessment_id and a.published;
  if v_assessment.id is null then raise exception 'Simulado não encontrado'; end if;
  if not exists (
    select 1 from public.enrollments e
    where e.profile_id = v_uid and e.course_id = v_assessment.course_id and e.status in ('ativa', 'concluida')
  ) then
    raise exception 'Sem permissão';
  end if;

  return jsonb_build_object(
    'assessment_id', v_assessment.id,
    'title', v_assessment.title,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id,
        'prompt', q.prompt,
        'options', q.options
      ) order by q.sort_order, q.created_at)
      from public.assessment_questions q
      where q.assessment_id = v_assessment.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.submit_assessment(
  p_assessment_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_assessment public.assessments;
  v_enrollment public.enrollments;
  v_total integer := 0;
  v_correct integer := 0;
  v_question record;
  v_answer integer;
  v_attempt uuid;
  v_review jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'Não autenticado'; end if;
  select * into v_assessment from public.assessments a where a.id = p_assessment_id and a.published;
  if v_assessment.id is null then raise exception 'Simulado não encontrado'; end if;

  select * into v_enrollment
  from public.enrollments e
  where e.profile_id = v_uid and e.course_id = v_assessment.course_id and e.status in ('ativa', 'concluida')
  limit 1;
  if v_enrollment.id is null then raise exception 'Sem permissão'; end if;

  for v_question in
    select q.id, q.correct_index
    from public.assessment_questions q
    where q.assessment_id = v_assessment.id
    order by q.sort_order
  loop
    v_total := v_total + 1;
    v_answer := nullif(p_answers ->> v_question.id::text, '')::integer;
    if v_answer is not null and v_answer = v_question.correct_index then
      v_correct := v_correct + 1;
    end if;
    v_review := v_review || jsonb_build_array(jsonb_build_object(
      'question_id', v_question.id,
      'correct_index', v_question.correct_index,
      'selected_index', v_answer
    ));
  end loop;

  insert into public.assessment_attempts (
    assessment_id, profile_id, enrollment_id, status, score, submitted_at, answers
  ) values (
    v_assessment.id, v_uid, v_enrollment.id, 'enviada',
    case when v_total = 0 then 0 else round((v_correct::numeric / v_total) * 100, 2) end,
    now(), coalesce(p_answers, '{}'::jsonb)
  )
  returning id into v_attempt;

  return jsonb_build_object(
    'attempt_id', v_attempt,
    'score', case when v_total = 0 then 0 else round((v_correct::numeric / v_total) * 100, 2) end,
    'correct', v_correct,
    'total', v_total,
    'review', v_review
  );
end;
$$;

create or replace function public.exam_access(p_enrollment_id uuid)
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
  v_url text;
  v_missing text[] := '{}';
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

  if not private.enrollment_paid(v_enrollment.id) then
    v_missing := array_append(v_missing, 'pagamento pendente');
  end if;
  if v_enrollment.status not in ('ativa', 'concluida') then
    v_missing := array_append(v_missing, 'matrícula ainda não liberada');
  end if;
  if private.required_docs_missing(v_enrollment.profile_id) then
    v_missing := array_append(v_missing, 'documentos obrigatórios pendentes');
  elsif not private.required_docs_approved(v_enrollment.profile_id) then
    v_missing := array_append(v_missing, 'documentos em análise ou recusados');
  end if;

  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;
  select * into v_settings from public.site_settings s where s.id = 1;
  v_url := nullif(trim(v_enrollment.exam_url_override), '');
  if v_url is null then v_url := nullif(trim(v_offer.default_exam_url), ''); end if;
  if v_url is null then v_url := nullif(trim(v_settings.default_exam_url), ''); end if;
  if v_url is null or v_url !~* '^https?://' then
    v_missing := array_append(v_missing, 'link da prova ainda não configurado');
    v_url := null;
  end if;

  if coalesce(array_length(v_missing, 1), 0) > 0 then
    return jsonb_build_object('available', false, 'missing', to_jsonb(v_missing));
  end if;

  return jsonb_build_object('available', true, 'exam_access_url', v_url, 'missing', '[]'::jsonb);
end;
$$;

revoke all on function public.student_dashboard() from public;
revoke all on function public.assessment_paper(uuid) from public;
revoke all on function public.submit_assessment(uuid, jsonb) from public;
revoke all on function public.exam_access(uuid) from public;
grant execute on function public.student_dashboard() to authenticated;
grant execute on function public.assessment_paper(uuid) to authenticated;
grant execute on function public.submit_assessment(uuid, jsonb) to authenticated;
grant execute on function public.exam_access(uuid) to authenticated;

revoke all on function private.enrollment_paid(uuid) from public;
revoke all on function private.required_docs_missing(uuid) from public;
revoke all on function private.required_docs_approved(uuid) from public;
