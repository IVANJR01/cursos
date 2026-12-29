-- Certificado anexado pela equipe na ficha do aluno.
-- A instituição emite; a plataforma só guarda e entrega o arquivo.
-- Pode ser executada mais de uma vez. Não altera nem apaga dados existentes.
-- Projeto: jyxutxxdhmtphjdptkfd. Execute depois de 20261228210000.

begin;

create table if not exists public.certificate_files (
  enrollment_id uuid primary key references public.enrollments (id) on delete restrict,
  profile_id uuid not null references public.profiles (id) on delete restrict,
  storage_path text not null unique,
  uploaded_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists certificate_files_profile_id_idx on public.certificate_files (profile_id);

alter table public.certificate_files enable row level security;
alter table public.certificate_files force row level security;
revoke all on table public.certificate_files from anon, authenticated;
grant select on table public.certificate_files to authenticated;
grant select, insert, update, delete on table public.certificate_files to service_role;

drop policy if exists certificate_files_select on public.certificate_files;
create policy certificate_files_select on public.certificate_files
  for select to authenticated
  using (profile_id = (select auth.uid()) or private.is_staff());

-- As funções abaixo rodam como dono da tabela; com "force" ele também precisa de regra.
drop policy if exists certificate_files_owner on public.certificate_files;
create policy certificate_files_owner on public.certificate_files
  for all to postgres using (true) with check (true);

-- Bucket privado: sem endereço público, só link assinado e curto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificates', 'certificates', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists certificates_storage_select on storage.objects;
create policy certificates_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'certificates'
    and (
      private.is_staff()
      or exists (
        select 1 from public.certificate_files f
        where f.storage_path = name and f.profile_id = (select auth.uid())
      )
    )
  );

drop policy if exists certificates_storage_insert on storage.objects;
create policy certificates_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'certificates' and private.is_staff());

drop policy if exists certificates_storage_delete on storage.objects;
create policy certificates_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificates' and private.is_staff());

-- Liga o arquivo enviado à matrícula. Devolve o caminho antigo para a tela apagar.
create or replace function public.admin_attach_certificate(p_enrollment_id uuid, p_storage_path text, p_confirmed boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_old text;
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;
  if p_confirmed is not true then
    raise exception 'Confirme que a instituição emitiu o certificado deste aluno';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id for update;
  if v_enrollment.id is null then
    raise exception 'Matrícula não encontrada';
  end if;
  if v_enrollment.status in ('cancelada', 'reprovada') then
    raise exception 'Matrícula cancelada ou reprovada não recebe certificado';
  end if;
  -- A pasta precisa ser a do aluno e da matrícula, para um arquivo não ir para outra pessoa.
  if p_storage_path is null
     or left(p_storage_path, 74) <> v_enrollment.profile_id::text || '/' || v_enrollment.id::text || '/'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'certificates' and o.name = p_storage_path) then
    raise exception 'Arquivo do certificado não encontrado';
  end if;

  select f.storage_path into v_old from public.certificate_files f where f.enrollment_id = v_enrollment.id;

  insert into public.certificate_files (enrollment_id, profile_id, storage_path, uploaded_by)
  values (v_enrollment.id, v_enrollment.profile_id, p_storage_path, (select auth.uid()))
  on conflict (enrollment_id) do update
  set storage_path = excluded.storage_path, uploaded_by = excluded.uploaded_by, created_at = now();

  update public.enrollments
  set certificate_status = 'Emitido pela instituição', updated_at = now()
  where id = v_enrollment.id;

  perform private.write_audit('certificate_attached', 'enrollments', v_enrollment.id::text,
    jsonb_build_object('storage_path', v_old, 'certificate_status', v_enrollment.certificate_status),
    jsonb_build_object('storage_path', p_storage_path, 'issued_by_institution_confirmed', true));

  return jsonb_build_object('ok', true, 'previous_path', nullif(v_old, p_storage_path));
end;
$$;

create or replace function public.admin_remove_certificate(p_enrollment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
begin
  if not private.is_staff() then
    raise exception 'Sem permissão';
  end if;
  delete from public.certificate_files f where f.enrollment_id = p_enrollment_id returning f.storage_path into v_old;
  if v_old is null then
    raise exception 'Esta matrícula não tem certificado anexado';
  end if;
  update public.enrollments set certificate_status = 'not_started', updated_at = now() where id = p_enrollment_id;
  perform private.write_audit('certificate_removed', 'enrollments', p_enrollment_id::text,
    jsonb_build_object('storage_path', v_old), '{}'::jsonb);
  return jsonb_build_object('ok', true, 'previous_path', v_old);
end;
$$;

revoke all on function public.admin_attach_certificate(uuid, text, boolean) from public, anon;
revoke all on function public.admin_remove_certificate(uuid) from public, anon;
grant execute on function public.admin_attach_certificate(uuid, text, boolean) to authenticated;
grant execute on function public.admin_remove_certificate(uuid) to authenticated;

commit;
