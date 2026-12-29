-- Quem deixa o contato no "Atendimento rápido" e depois responde às perguntas: guarda as respostas no mesmo contato.
-- Só aceita o código das opções, só para contato das últimas 24 horas, e não devolve nada.
begin;

create or replace function public.save_lead_answers(p_lead_id uuid, p_source text, p_stage_interest text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_source is null or char_length(p_source) > 40 or p_source !~ '^percurso(:[a-z-]{1,12}){1,4}$' then
    return;
  end if;
  if p_stage_interest is null or p_stage_interest not in ('Ensino Fundamental', 'Ensino Médio', 'Não lembra a etapa') then
    return;
  end if;
  update public.leads
  set source = p_source, stage_interest = p_stage_interest, updated_at = now()
  where id = p_lead_id and created_at > now() - interval '24 hours';
end;
$$;

revoke all on function public.save_lead_answers(uuid, text, text) from public;
grant execute on function public.save_lead_answers(uuid, text, text) to anon, authenticated;

commit;
