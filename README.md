# Termine Seus Estudos

Landing e base da plataforma (Fases 1 a 5).

## Configuração

1. Use um projeto Supabase novo e dedicado. Não aplique este schema no projeto antigo.
2. No SQL Editor, execute `supabase/migrations/20261221120000_fase1_schema.sql`, depois `supabase/migrations/20261221153000_fase2_presell.sql`, `supabase/migrations/20261221180000_fase3_checkout.sql`, `supabase/migrations/20261221200000_fase4_aluno.sql` e, por fim, `supabase/migrations/20261221210000_fase5_admin.sql`.
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_SITE_URL`.
4. Crie o login `3msolucoes02@gmail.com` e então execute o SQL comentado em `supabase/promote_admin.sql`.

## Desenvolvimento

```bash
npm install
npm run dev
npm run build
```

Rotas: `/`, `/cursos`, `/cursos/:slug`, `/matricula/:slug`, `/entrar`, `/recuperar-senha`, `/aluno/*`, `/admin/*`, `/termos`, `/privacidade`.

Checklists: `docs/fase-1-validacao.md`, `docs/fase-2-validacao.md`, `docs/fase-3-validacao.md`, `docs/fase-4-validacao.md` e `docs/fase-5-validacao.md`.

Não execute `supabase/legacy/schema-zip-descartado.sql`.
