# Fase 6 — QA e segurança

Pare aqui. A consolidação dos merges e a publicação ficam para a sua revisão.

O projeto antigo `tolcsfxneewrxjoyweap` não foi alterado.

## Problemas encontrados e corrigidos

| Severidade | Problema | Correção |
| --- | --- | --- |
| Alta | Equipe podia alterar matrícula, pagamento, documento, lead e `site_settings` direto pela API, sem passar pela RPC auditada. | `supabase/migrations/20261221220000_fase6_hardening.sql` remove essas policies e grants de update. As RPCs `SECURITY DEFINER` continuam sendo o caminho de escrita. |
| Alta | Aluno podia sobrescrever no Storage o arquivo de um documento já aprovado. | A policy de update do bucket `student-documents` recusa o caminho de documento `approved`. |
| Alta | Webhook do Mercado Pago aceitava chamada sem `MP_WEBHOOK_SECRET`. | `supabase/functions/mp-webhook/index.ts` responde 503 se o segredo não estiver configurado e 401 se a assinatura falhar. |
| Média | `create-mp-preference` não conferia se a conta era aluno ativo. | A função recusa perfil inativo ou papel diferente de `aluno`. |
| Média | ID de GA4 ou Meta Pixel ia direto para a URL do script. | `src/lib/tracking.ts` só carrega `G-` alfanumérico e pixel numérico, e só depois do consentimento. |
| Média | Rota desconhecida redirecionava para a home. | `src/pages/NotFound.tsx` mostra página 404. |
| Média | `vercel.json` não enviava cabeçalhos de segurança e o rewrite podia cobrir arquivos públicos. | Rewrite preserva assets, `robots.txt` e `sitemap.xml`. Cabeçalhos: `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`. |
| Baixa | No celular, a barra fixa podia cobrir um CTA encostado na borda de baixo. | `src/pages/Landing.tsx` reserva espaço inferior no mobile. |
| Baixa | Presell carregava o JavaScript do aluno e do admin. | `React.lazy` separa `/aluno/*` e `/admin/*`. O bundle principal caiu de cerca de 513 kB para 452 kB. |
| Baixa | Canonical, Open Graph, robots e sitemap ficavam fixos no endereço `.vercel.app` mesmo com outro `VITE_SITE_URL`. | O build substitui esse endereço pelo `VITE_SITE_URL` quando ele está definido. |

## O que a auditoria confirmou sem mudança

- RLS ligado nas tabelas expostas, inclusive `lead_status_history` e `assessment_questions`.
- Funções `SECURITY DEFINER` com `search_path` vazio.
- Aluno não altera o próprio `role`, status de matrícula, pagamento, documento, certificado nem `exam_url_override`.
- Último admin ativo protegido. `audit_logs` sem update/delete pelo cliente, com trigger de imutabilidade.
- Buckets privados, URL assinada, PDF/imagem até 10 MB.
- Frontend sem `service_role`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` ou `sb_secret`.
- Markdown, embed e CSV sanitizados. Banner de cookies bloqueia GA4 e Pixel antes do consentimento.
- Sem preço `R$ 0,00` no checkout. Sem depoimento sem consentimento e publicação. Sem promessa de certificado quando a instituição está vazia.
- `public/og-image.png` está em 1200×630.
- `robots.txt` bloqueia `/admin` e `/aluno`.

## Riscos residuais

- Policies, RPCs, Storage e webhook só podem ser confirmados ao vivo depois das migrações e secrets no projeto novo.
- Preço, Pix, Mercado Pago, WhatsApp, certificadora e link da prova dependem de cadastro real.
- O endereço público continua `https://termine-seus-estudos.vercel.app` até existir domínio próprio e `VITE_SITE_URL` no build da Vercel.
- `site_settings.site_url` é gravado pelo admin, mas as meta tags estáticas seguem o `VITE_SITE_URL` do build.

## Smoke test

1. Desktop e celular: `/`, `/cursos`, `/cursos/ensino-fundamental`, `/entrar`, `/termos`, `/privacidade` e um endereço inexistente com a página 404.
2. Sem login, `/aluno` e `/admin` vão para `/entrar`.
3. Checkout sem preço ou meio de pagamento não mostra `R$ 0,00`.
4. Banner de cookies aparece antes de qualquer script de analytics, se o banner estiver ativo.
5. Depois das migrações: aluno não abre `/admin`; atendente não grava configuração, papel, preço nem auditoria; Pix e documento aprovados liberam `exam_access` só com link configurado.
6. `npm test`, `npm run typecheck`, `npm run lint` e `npm run build` passam. O CI do PR da Fase 6 também.
