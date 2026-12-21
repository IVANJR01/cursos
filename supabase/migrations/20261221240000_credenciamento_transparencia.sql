-- Credenciamento e Transparência — comprovantes institucionais anonimizados.
-- Idempotente. Não altera as 7 migrações anteriores.
-- Rode depois de 20261221230000_fase7_payment_methods.sql, só no projeto jyxutxxdhmtphjdptkfd.
-- Não execute em tolcsfxneewrxjoyweap nem em bwqfcnrqbaisnhiyhzht.

alter table public.site_settings
  add column if not exists transparency_intro text not null default '';

create table if not exists public.institutional_proofs (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  caption text not null default '',
  storage_path text not null unique,
  is_published boolean not null default false,
  anonymized_confirmed boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint institutional_proofs_title_len check (char_length(title) <= 120),
  constraint institutional_proofs_caption_len check (char_length(caption) <= 240),
  constraint institutional_proofs_path_len check (char_length(storage_path) <= 240)
);

create index if not exists institutional_proofs_published_idx
  on public.institutional_proofs (is_published, sort_order, created_at desc);

alter table public.institutional_proofs enable row level security;
alter table public.institutional_proofs force row level security;

drop policy if exists institutional_proofs_public_read on public.institutional_proofs;
create policy institutional_proofs_public_read on public.institutional_proofs
  for select to anon, authenticated
  using (is_published = true and anonymized_confirmed = true);

drop policy if exists institutional_proofs_admin_all on public.institutional_proofs;
create policy institutional_proofs_admin_all on public.institutional_proofs
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

revoke all on table public.institutional_proofs from anon, authenticated;
grant select on table public.institutional_proofs to anon, authenticated;
grant insert, update, delete on table public.institutional_proofs to authenticated;
grant select, insert, update, delete on table public.institutional_proofs to service_role;

grant select (transparency_intro) on table public.site_settings to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'institutional-proofs',
  'institutional-proofs',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists institutional_proofs_storage_select on storage.objects;
create policy institutional_proofs_storage_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'institutional-proofs');

drop policy if exists institutional_proofs_storage_insert on storage.objects;
create policy institutional_proofs_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'institutional-proofs'
    and private.is_admin()
    and (storage.foldername(name))[1] = 'public'
  );

drop policy if exists institutional_proofs_storage_update on storage.objects;
create policy institutional_proofs_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'institutional-proofs' and private.is_admin())
  with check (bucket_id = 'institutional-proofs' and private.is_admin());

drop policy if exists institutional_proofs_storage_delete on storage.objects;
create policy institutional_proofs_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'institutional-proofs' and private.is_admin());

create or replace function public.admin_save_settings(p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.site_settings;
  v_consult text := left(trim(coalesce(p_settings->>'authorization_consult_url', '')), 300);
  v_certificate text := left(trim(coalesce(p_settings->>'certificate_consult_url', '')), 300);
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  if v_consult <> '' and v_consult !~* '^https://' then
    raise exception 'Link de consulta da autorização precisa ser https://';
  end if;
  if v_certificate <> '' and v_certificate !~* '^https://' then
    raise exception 'Link de consulta do certificado precisa ser https://';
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
    authorization_consult_url = case
      when p_settings ? 'authorization_consult_url' then v_consult
      else authorization_consult_url
    end,
    certificate_consult_url = case
      when p_settings ? 'certificate_consult_url' then v_certificate
      else certificate_consult_url
    end,
    transparency_intro = case
      when p_settings ? 'transparency_intro' then left(coalesce(p_settings->>'transparency_intro', ''), 500)
      else transparency_intro
    end,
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

create or replace function public.admin_register_institutional_proof(
  p_title text,
  p_caption text,
  p_storage_path text,
  p_anonymized_confirmed boolean,
  p_publish boolean default false,
  p_sort_order integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := left(trim(coalesce(p_title, '')), 120);
  v_caption text := left(trim(coalesce(p_caption, '')), 240);
  v_path text := left(trim(coalesce(p_storage_path, '')), 240);
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;
  if v_title = '' then
    raise exception 'Informe um título público do comprovante';
  end if;
  if v_path !~ '^public/[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$' then
    raise exception 'Caminho do comprovante inválido';
  end if;
  if not coalesce(p_anonymized_confirmed, false) then
    raise exception 'Confirme que a imagem foi anonimizada antes de enviar';
  end if;
  if coalesce(p_publish, false) and not coalesce(p_anonymized_confirmed, false) then
    raise exception 'Só publique comprovante anonimizado';
  end if;

  insert into public.institutional_proofs (
    title, caption, storage_path, anonymized_confirmed, is_published, sort_order, created_by
  ) values (
    v_title,
    v_caption,
    v_path,
    true,
    coalesce(p_publish, false),
    coalesce(p_sort_order, 0),
    (select auth.uid())
  )
  returning id into v_id;

  perform private.write_audit(
    'institutional_proof_created',
    'institutional_proofs',
    v_id::text,
    '{}'::jsonb,
    jsonb_build_object('title', v_title, 'is_published', coalesce(p_publish, false), 'storage_path', v_path)
  );

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.admin_set_institutional_proof(
  p_id uuid,
  p_title text default null,
  p_caption text default null,
  p_is_published boolean default null,
  p_anonymized_confirmed boolean default null,
  p_sort_order integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.institutional_proofs;
  v_publish boolean;
  v_anon boolean;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;

  select * into v_old from public.institutional_proofs p where p.id = p_id;
  if v_old.id is null then
    raise exception 'Comprovante não encontrado';
  end if;

  v_anon := coalesce(p_anonymized_confirmed, v_old.anonymized_confirmed);
  v_publish := coalesce(p_is_published, v_old.is_published);
  if v_publish and not v_anon then
    raise exception 'Só publique comprovante anonimizado';
  end if;

  update public.institutional_proofs
  set
    title = case when p_title is null then title else left(trim(p_title), 120) end,
    caption = case when p_caption is null then caption else left(trim(p_caption), 240) end,
    anonymized_confirmed = v_anon,
    is_published = v_publish,
    sort_order = coalesce(p_sort_order, sort_order),
    updated_at = now()
  where id = p_id;

  perform private.write_audit(
    'institutional_proof_updated',
    'institutional_proofs',
    p_id::text,
    jsonb_build_object('is_published', v_old.is_published, 'title', v_old.title),
    jsonb_build_object('is_published', v_publish, 'title', coalesce(p_title, v_old.title))
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_delete_institutional_proof(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.institutional_proofs;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão';
  end if;

  select * into v_old from public.institutional_proofs p where p.id = p_id;
  if v_old.id is null then
    raise exception 'Comprovante não encontrado';
  end if;

  delete from public.institutional_proofs where id = p_id;

  perform private.write_audit(
    'institutional_proof_deleted',
    'institutional_proofs',
    p_id::text,
    jsonb_build_object('title', v_old.title, 'storage_path', v_old.storage_path),
    '{}'::jsonb
  );

  return jsonb_build_object('ok', true, 'storage_path', v_old.storage_path);
end;
$$;

revoke all on function public.admin_save_settings(jsonb) from public;
revoke all on function public.admin_register_institutional_proof(text, text, text, boolean, boolean, integer) from public;
revoke all on function public.admin_set_institutional_proof(uuid, text, text, boolean, boolean, integer) from public;
revoke all on function public.admin_delete_institutional_proof(uuid) from public;

grant execute on function public.admin_save_settings(jsonb) to authenticated;
grant execute on function public.admin_register_institutional_proof(text, text, text, boolean, boolean, integer) to authenticated;
grant execute on function public.admin_set_institutional_proof(uuid, text, text, boolean, boolean, integer) to authenticated;
grant execute on function public.admin_delete_institutional_proof(uuid) to authenticated;
