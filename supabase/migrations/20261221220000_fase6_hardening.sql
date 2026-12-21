-- Fase 6 — reforço de RLS, storage e auditoria.
-- Idempotente. Não altera as migrações das Fases 1 a 5.
-- Rode depois de 20261221210000_fase5_admin.sql, no projeto novo.
-- Não execute no projeto antigo.

-- Matrícula, pagamento, documento e configuração passam só pelas RPCs auditadas.
drop policy if exists enrollments_staff_update on public.enrollments;
revoke update on table public.enrollments from authenticated;

drop policy if exists payments_staff_update on public.payments;
revoke update on table public.payments from authenticated;

drop policy if exists student_documents_staff_update on public.student_documents;
drop policy if exists student_documents_update_own on public.student_documents;

drop policy if exists leads_staff_update on public.leads;
revoke update on table public.leads from authenticated;

drop policy if exists site_settings_admin_update on public.site_settings;
revoke update on table public.site_settings from authenticated;

-- Aluno reenvia documento só enquanto ele não estiver aprovado. A RPC da equipe continua SECURITY DEFINER.
create policy student_documents_update_own on public.student_documents
  for update to authenticated
  using (profile_id = (select auth.uid()) and status in ('pending', 'rejected'))
  with check (profile_id = (select auth.uid()) and status = 'pending');

grant update on table public.student_documents to authenticated;

-- Arquivo de documento aprovado não pode ser sobrescrito pelo aluno.
drop policy if exists student_documents_storage_update on storage.objects;
create policy student_documents_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.student_documents d
      where d.storage_path = name
        and d.profile_id = (select auth.uid())
        and d.status = 'approved'
    )
  )
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function private.audit_offer_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, entity, entity_id, payload, before_state, after_state)
  values (
    (select auth.uid()),
    'offer_updated',
    'offers',
    new.id::text,
    jsonb_build_object('price_cents', new.price_cents, 'active', new.active),
    jsonb_build_object('price_cents', old.price_cents, 'active', old.active, 'title', old.title),
    jsonb_build_object('price_cents', new.price_cents, 'active', new.active, 'title', new.title)
  );
  return new;
end;
$$;

drop trigger if exists offers_audit_change on public.offers;
create trigger offers_audit_change
  after update on public.offers
  for each row execute function private.audit_offer_change();
