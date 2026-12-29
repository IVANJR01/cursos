-- O histórico escolar passa a ser opcional. Os outros quatro documentos continuam obrigatórios.

create or replace function private.required_docs_missing(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(array['rg_front', 'rg_back', 'cpf', 'address_proof']) as req(kind)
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
    from unnest(array['rg_front', 'rg_back', 'cpf', 'address_proof']) as req(kind)
    where not exists (
      select 1 from public.student_documents d
      where d.profile_id = p_profile_id
        and d.kind = req.kind
        and d.status = 'approved'
    )
  );
$$;
