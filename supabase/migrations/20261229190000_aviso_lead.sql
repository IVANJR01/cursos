-- Avisa o dono por e-mail quando entra um contato novo, por qualquer formulário do site.
-- O banco chama a função notify-lead só com o id do contato. Nome e telefone nunca vão nessa chamada.
begin;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$$;

-- Um registro por contato: impede aviso repetido e guarda o resultado do envio.
create table if not exists private.lead_alerts (
  lead_id uuid primary key references public.leads (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  result text not null default 'enviando'
);
alter table private.lead_alerts enable row level security;
revoke all on table private.lead_alerts from public, anon, authenticated;

-- Entrega os dados uma única vez, só para contato recente. Quem repetir a chamada não recebe nada.
create or replace function public.claim_lead_alert(p_lead_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead public.leads;
begin
  select * into v_lead from public.leads l
  where l.id = p_lead_id and l.created_at > now() - interval '1 hour';
  if v_lead.id is null then
    return null;
  end if;

  -- A mesma pessoa enviando de novo em seguida, com a mesma etapa, não gera outro e-mail.
  if exists (
    select 1 from private.lead_alerts a join public.leads l on l.id = a.lead_id
    where l.id <> v_lead.id and l.phone = v_lead.phone and l.stage_interest = v_lead.stage_interest
      and a.result in ('enviando', 'enviado') and a.claimed_at > now() - interval '10 minutes'
  ) then
    return null;
  end if;

  insert into private.lead_alerts (lead_id) values (v_lead.id) on conflict do nothing;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_lead.id,
    'full_name', v_lead.full_name,
    'phone', v_lead.phone,
    'stage_interest', v_lead.stage_interest,
    'source', v_lead.source,
    'created_at', v_lead.created_at
  );
end;
$$;

create or replace function public.finish_lead_alert(p_lead_id uuid, p_result text)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.lead_alerts set result = left(p_result, 200) where lead_id = p_lead_id;
$$;

revoke all on function public.claim_lead_alert(uuid) from public, anon, authenticated;
revoke all on function public.finish_lead_alert(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_lead_alert(uuid) to service_role;
grant execute on function public.finish_lead_alert(uuid, text) to service_role;

-- O pedido só sai depois que o contato foi gravado. Se o aviso falhar, o contato continua salvo.
create or replace function private.notify_new_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://jyxutxxdhmtphjdptkfd.supabase.co/functions/v1/notify-lead',
    body := jsonb_build_object('lead_id', new.id),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  raise warning 'aviso de contato não enviado: %', sqlerrm;
  return new;
end;
$$;
revoke all on function private.notify_new_lead() from public;

drop trigger if exists leads_notify_owner on public.leads;
create trigger leads_notify_owner
  after insert on public.leads
  for each row execute function private.notify_new_lead();

commit;
