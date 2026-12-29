-- Fotos de provas sociais enviadas pela equipe no painel.
-- O bucket é privado: o visitante só abre a foto enquanto ela estiver publicada e autorizada.
-- Pode ser executada mais de uma vez. Não altera nem apaga dados existentes.
-- Projeto: jyxutxxdhmtphjdptkfd. Execute depois de 20261228220000.

begin;

create table if not exists public.proof_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  caption text not null default '' check (char_length(caption) <= 160),
  consent_granted boolean not null default false,
  is_published boolean not null default false,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint proof_photos_publish_requires_consent check (not is_published or consent_granted)
);

alter table public.proof_photos enable row level security;
alter table public.proof_photos force row level security;
revoke all on table public.proof_photos from anon, authenticated;
-- created_by fica fora: o site não precisa saber quem enviou.
grant select (id, storage_path, caption, consent_granted, is_published, created_at) on public.proof_photos to anon, authenticated;
grant insert (storage_path, caption, consent_granted, is_published) on public.proof_photos to authenticated;
grant update (caption, consent_granted, is_published) on public.proof_photos to authenticated;
grant delete on table public.proof_photos to authenticated;
grant select, insert, update, delete on table public.proof_photos to service_role;

drop policy if exists proof_photos_public_read on public.proof_photos;
create policy proof_photos_public_read on public.proof_photos
  for select to anon, authenticated
  using (is_published and consent_granted);

drop policy if exists proof_photos_staff on public.proof_photos;
create policy proof_photos_staff on public.proof_photos
  for all to authenticated
  using (private.is_staff())
  with check (private.is_staff());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proof-photos', 'proof-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- A consulta abaixo respeita as regras da tabela: quem não é da equipe só acha foto publicada.
drop policy if exists proof_photos_storage_read on storage.objects;
create policy proof_photos_storage_read on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'proof-photos'
    and exists (select 1 from public.proof_photos p where p.storage_path = name and p.is_published and p.consent_granted)
  );

drop policy if exists proof_photos_storage_staff_read on storage.objects;
create policy proof_photos_storage_staff_read on storage.objects
  for select to authenticated
  using (bucket_id = 'proof-photos' and private.is_staff());

drop policy if exists proof_photos_storage_insert on storage.objects;
create policy proof_photos_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proof-photos' and private.is_staff());

drop policy if exists proof_photos_storage_delete on storage.objects;
create policy proof_photos_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'proof-photos' and private.is_staff());

commit;
