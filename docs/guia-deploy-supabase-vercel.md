# Guia de deploy — Supabase e Vercel

Não use e não altere o projeto antigo `tolcsfxneewrxjoyweap`.

## Ordem de merge

Os PRs estão em pilha. Faça merge nesta ordem, sempre na `main`, sem squash que pule um degrau:

1. PR #1 — `cursor/fase-1-fundacao-f8f4`
2. PR #2 — `cursor/fase-2-presell-f8f4`
3. PR #4 — `cursor/fase-3-checkout-f8f4`
4. PR #5 — `cursor/fase-4-aluno-f8f4`
5. PR #6 — `cursor/fase-5-admin-f8f4`
6. PR da Fase 6 — `cursor/fase-6-qa-f8f4`

Depois de cada merge, o próximo PR precisa continuar apontando para a `main` ou ser rebaseado. Não publique produção antes dessa consolidação e da sua revisão.

## Migrações, em ordem, no projeto novo

1. `supabase/migrations/20261221120000_fase1_schema.sql`
2. `supabase/migrations/20261221153000_fase2_presell.sql`
3. `supabase/migrations/20261221180000_fase3_checkout.sql`
4. `supabase/migrations/20261221200000_fase4_aluno.sql`
5. `supabase/migrations/20261221210000_fase5_admin.sql`
6. `supabase/migrations/20261221220000_fase6_hardening.sql`
7. `supabase/migrations/20261221230000_fase7_payment_methods.sql` — somente depois do merge da Fase 7, no projeto `jyxutxxdhmtphjdptkfd`.
8. `supabase/migrations/20261221240000_credenciamento_transparencia.sql` — somente depois do merge do PR de Credenciamento e Transparência, no projeto `jyxutxxdhmtphjdptkfd`.
9. `supabase/migrations/20261228210000_correcoes_urgentes.sql` — detalhes em `docs/correcoes-urgentes-2026-12-28.md`.

Não execute `supabase/legacy/schema-zip-descartado.sql`.

## Primeiro admin

1. Crie o login `3msolucoes02@gmail.com` em Authentication, ou pelo cadastro em `/entrar`.
2. No SQL Editor do projeto novo, execute o SQL comentado em `supabase/promote_admin.sql`.
3. Confira `select id, email, role from public.profiles where email = '3msolucoes02@gmail.com';`.

## Secrets e Edge Functions

No projeto novo:

```bash
supabase secrets set \
  MP_ACCESS_TOKEN=SEU_ACCESS_TOKEN \
  MP_WEBHOOK_SECRET=SEU_SEGREDO_DO_WEBHOOK \
  SITE_URL=https://termine-seus-estudos.vercel.app

supabase functions deploy create-mp-preference
supabase functions deploy mp-webhook
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já existem no ambiente das funções. Não coloque esses secrets em variável `VITE_`.

O webhook do Mercado Pago deve apontar para `https://<project-ref-novo>.supabase.co/functions/v1/mp-webhook`. Sem `MP_WEBHOOK_SECRET`, a função responde 503 e não confirma pagamento.

## Variáveis da Vercel

Somente estas entram no frontend:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SITE_URL`

Depois de salvar, faça um novo deploy para o Vite embutir os valores e para o build reescrever canonical, Open Graph, `robots.txt` e `sitemap.xml`.

Em Authentication → URL Configuration, inclua `VITE_SITE_URL` e `http://localhost:5173`, inclusive `/recuperar-senha`.
