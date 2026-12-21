# Fase 1 — validação

Pare aqui. A Fase 2 só começa depois da sua validação.

O MCP desta sessão não enxerga a conta nova (`3msolucoes02@gmail.com`). O projeto antigo `tolcsfxneewrxjoyweap` não foi usado nem alterado.

## 1. Rodar o schema no projeto novo

1. Abra o projeto novo no Supabase.
2. SQL Editor → cole o conteúdo de `supabase/migrations/20261221120000_fase1_schema.sql` → Run.
3. O arquivo é idempotente: pode rodar de novo. Ele não apaga dados e não cria `public.alunos`.
4. Não rode `supabase/legacy/schema-zip-descartado.sql`.

## 2. Variáveis

Local: copie `.env.example` para `.env` e preencha com o projeto **novo**.

Vercel → Project → Settings → Environment Variables, nos ambientes Production, Preview e Development:

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref-novo>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | chave pública anon ou publishable do projeto novo |
| `VITE_SITE_URL` | URL pública do site, por exemplo `https://termine-seus-estudos.vercel.app` |

Não cadastre `service_role`, `sb_secret` nem senha do banco em variável `VITE_`. Depois de salvar, faça um novo deploy para o Vite embutir os valores.

Em Authentication → URL Configuration, inclua `VITE_SITE_URL` e `http://localhost:5173` em Site URL / Redirect URLs, inclusive `/recuperar-senha`.

## 3. Primeiro admin

1. Crie o login de `3msolucoes02@gmail.com` em `/entrar` ou em Authentication → Users.
2. No SQL Editor, descomente e execute `supabase/promote_admin.sql`.
3. Saia e entre de novo. `/admin` deve abrir. Um aluno deve ser mandado para `/aluno`.

O trigger cria todo cadastro público com `role = aluno`. O frontend não atualiza `profiles.role`.

## 4. Checklist manual de segurança

Faça estes testes com a chave pública, nunca com service role.

1. Visitante anônimo envia o formulário. A linha aparece em `leads` para a equipe. Um `select` em `leads` com a chave anônima falha ou volta vazio.
2. Crie um aluno A e um aluno B.
3. Logado como aluno A, `select` em `leads` não retorna leads.
4. Logado como aluno A, `select` em `profiles`, `enrollments`, `payments` e `student_documents` não retorna linhas do aluno B.
5. Logado como aluno A, `update profiles set role = 'admin'` não altera o papel. O grant de coluna e o trigger bloqueiam.
6. Aluno A abre `/admin` e é redirecionado para `/aluno`.
7. Visitante sem login abre `/aluno` ou `/admin` e vai para `/entrar`.
8. Aluno A não lê `payment_settings` nem `audit_logs`.
9. Bucket `student-documents` e `payment-proofs` estão privados. URL pública do arquivo não abre. A leitura usa URL assinada da sessão.
10. Com `price_cents = 0` ou Pix/cartão desligados, `/cursos/ensino-medio` e `/matricula/ensino-medio` não mostram cobrança de R$ 0,00 e encaminham ao atendimento.
11. Com instituição vazia em `site_settings`, a home não mostra CNPJ fictício nem promete certificado autorizado.

## 5. O que ficou para a Fase 2

Área completa do aluno, gestão de leads e matrículas no painel, upload com URL assinada na interface, e promoção de papéis pelo admin.
