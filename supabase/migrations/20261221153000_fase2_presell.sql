-- Fase 2 — presell, UTMs, consentimento de cookies e campos públicos.
-- Idempotente. Não altera o arquivo da Fase 1.
-- Rode depois de 20261221120000_fase1_schema.sql, no projeto novo.
-- Não execute no projeto antigo.

alter table public.site_settings
  add column if not exists whatsapp_default_message text not null default '',
  add column if not exists cookie_banner_text text not null default '';

alter table public.courses
  add column if not exists is_featured_presell boolean not null default false;

alter table public.leads
  add column if not exists course_slug text not null default '',
  add column if not exists fbclid text not null default '',
  add column if not exists gclid text not null default '';

alter table public.testimonials
  add column if not exists is_published boolean not null default false,
  add column if not exists consent_granted boolean not null default false;

alter table public.consents
  add column if not exists analytics boolean,
  add column if not exists marketing boolean,
  add column if not exists page_path text not null default '';

-- Mantém os nomes da Fase 1 e os nomes pedidos na Fase 2 alinhados.
update public.testimonials
set
  is_published = published,
  consent_granted = authorized
where is_published is distinct from published
   or consent_granted is distinct from authorized;

alter table public.testimonials
  drop constraint if exists testimonials_publish_requires_consent;

alter table public.testimonials
  add constraint testimonials_publish_requires_consent
  check (is_published = false or consent_granted = true);

create or replace function private.sync_testimonial_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.is_published := coalesce(new.is_published, false) or coalesce(new.published, false);
    new.consent_granted := coalesce(new.consent_granted, false) or coalesce(new.authorized, false);
  else
    if new.is_published is not distinct from old.is_published
       and new.published is distinct from old.published then
      new.is_published := new.published;
    end if;
    if new.consent_granted is not distinct from old.consent_granted
       and new.authorized is distinct from old.authorized then
      new.consent_granted := new.authorized;
    end if;
  end if;

  new.published := new.is_published;
  new.authorized := new.consent_granted;
  return new;
end;
$$;

drop trigger if exists testimonials_sync_flags on public.testimonials;
create trigger testimonials_sync_flags
  before insert or update on public.testimonials
  for each row execute function private.sync_testimonial_flags();

update public.courses
set is_featured_presell = true
where slug in ('ensino-fundamental', 'ensino-medio')
  and is_featured_presell = false;

-- Leitura pública continua só de linhas publicadas e com consentimento.
drop policy if exists testimonials_public_read on public.testimonials;
create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated
  using (is_published = true and consent_granted = true);

-- Visitante anônimo continua só inserindo lead. Sem select/update/delete.
revoke select, update, delete on table public.leads from anon;
grant insert on table public.leads to anon, authenticated;

drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads
  for insert to anon, authenticated
  with check (
    consent = true
    and char_length(course_slug) <= 80
    and char_length(fbclid) <= 200
    and char_length(gclid) <= 200
    and char_length(utm_source) <= 120
    and char_length(utm_medium) <= 120
    and char_length(utm_campaign) <= 120
    and char_length(utm_content) <= 120
    and char_length(utm_term) <= 120
  );

-- Consentimento de cookies do visitante, sem abrir leitura de consents.
create or replace function public.record_cookie_consent(
  p_analytics boolean,
  p_marketing boolean,
  p_text text,
  p_page_path text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.consents (kind, consent_text, analytics, marketing, page_path, profile_id)
  values (
    'cookies',
    left(coalesce(p_text, ''), 500),
    coalesce(p_analytics, false),
    coalesce(p_marketing, false),
    left(coalesce(p_page_path, ''), 200),
    (select auth.uid())
  );
end;
$$;

revoke all on function public.record_cookie_consent(boolean, boolean, text, text) from public;
grant execute on function public.record_cookie_consent(boolean, boolean, text, text) to anon, authenticated;

-- Campos públicos de configuração. Não inclui payment_settings.
grant select on table public.site_settings to anon, authenticated;
grant select on table public.courses to anon, authenticated;
grant select on table public.offers to anon, authenticated;
grant select on table public.testimonials to anon, authenticated;
