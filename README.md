# Termine Seus Estudos

Landing e base da plataforma (Fases 1 a 8).

## Configuração

1. Use um projeto Supabase novo e dedicado. Não aplique este schema no projeto antigo.
2. No SQL Editor, execute, nesta ordem: `supabase/migrations/20261221120000_fase1_schema.sql`, `supabase/migrations/20261221153000_fase2_presell.sql`, `supabase/migrations/20261221180000_fase3_checkout.sql`, `supabase/migrations/20261221200000_fase4_aluno.sql`, `supabase/migrations/20261221210000_fase5_admin.sql`, `supabase/migrations/20261221220000_fase6_hardening.sql` e, depois do merge da Fase 7, `supabase/migrations/20261221230000_fase7_payment_methods.sql`.
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_SITE_URL`.
4. Crie o login `3msolucoes02@gmail.com` e então execute o SQL comentado em `supabase/promote_admin.sql`.

## Desenvolvimento

```bash
npm install
npm run dev
npm run build
npm test
```

Rotas: `/`, `/cursos`, `/cursos/:slug`, `/matricula/:slug`, `/entrar`, `/recuperar-senha`, `/aluno/*`, `/admin/*`, `/admin/pagamentos`, `/termos`, `/privacidade`.

Checklists: `docs/fase-1-validacao.md`, `docs/fase-2-validacao.md`, `docs/fase-3-validacao.md`, `docs/fase-4-validacao.md`, `docs/fase-5-validacao.md`, `docs/fase-6-qa-seguranca.md`, `docs/fase-7-pagamentos-admin.md` e `docs/fase-8-design-conversao.md`. Deploy: `docs/guia-deploy-supabase-vercel.md` e `docs/checklist-dominio-proprio.md`.

Não execute `supabase/legacy/schema-zip-descartado.sql`.
