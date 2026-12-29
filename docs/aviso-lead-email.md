# Aviso de contato novo por e-mail

Todo contato gravado em `public.leads` (formulário "Atendimento rápido" e percurso `/comecar`) gera um e-mail com nome, WhatsApp, etapa, as respostas das perguntas (quando houver) e o botão "Chamar no WhatsApp".

Caminho: gatilho `leads_notify_owner` > `pg_net` > função `notify-lead` > Resend. Se o aviso falhar, o contato continua salvo no painel.

## Para ligar

1. Criar conta em https://resend.com com o e-mail que vai receber os avisos. Sem domínio próprio, o Resend só entrega para o e-mail dono da conta.
2. No Supabase, em Edge Functions > Secrets: `RESEND_API_KEY` (chave com permissão "Sending access") e `LEAD_ALERT_EMAIL` (o mesmo e-mail da conta).
3. Publicar a função `notify-lead` com "Verify JWT with legacy secret" desligado.
4. Rodar `supabase/migrations/20261229190000_aviso_lead.sql`.
5. Conferir: `GET /functions/v1/notify-lead` devolve `{"ready":true}`; depois enviar um contato de teste pelo site.

Plano grátis do Resend: 100 e-mails por dia e 3.000 por mês.

Resultado de cada envio: `select * from private.lead_alerts order by claimed_at desc;`

Para desligar: `drop trigger leads_notify_owner on public.leads;`

Com domínio próprio verificado no Resend, `LEAD_ALERT_FROM` troca o remetente e o aviso pode ir para qualquer e-mail.

## Respostas das perguntas

As respostas do `/comecar` ficam em `leads.source`, no formato `percurso:objetivo:receio:preparo:situacao`, e são lidas por `supabase/functions/_shared/leadAnswers.ts` (painel e e-mail). Quem deixa o contato antes e responde depois é atualizado pela função `save_lead_answers` (migração `20261229200000`).
