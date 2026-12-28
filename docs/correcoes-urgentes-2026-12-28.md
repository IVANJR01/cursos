# Correções urgentes — 28/12/2026

## O que mudou

1. **Pagamento.** O envio do comprovante (Pix e link externo) e a confirmação do Mercado Pago falhavam com "Estes campos da matrícula só a equipe altera". A proteção continua valendo para acesso direto do aluno e não barra mais as funções do sistema.
2. **Matrícula.** O aluno não consegue mais criar matrícula direto no banco. O único caminho é `start_enrollment`, o mesmo que o site já usa.
3. **Senha.** `/recuperar-senha` agora tem a etapa de criar a senha nova, e avisa quando o link venceu.
4. **Textos.** Saíram do site as frases internas sobre checkout, cadastro da instituição e códigos de status.
5. **Bibliotecas.** `react-router-dom` 7, `supabase-js` 2 atual, `zod` 4 e `@hookform/resolvers` 5. `npm audit --omit=dev` sem ocorrências.

## Como colocar no ar

1. No Supabase `jyxutxxdhmtphjdptkfd`, abra o SQL Editor e execute `supabase/migrations/20261228210000_correcoes_urgentes.sql`. Funciona também com o site atual, então pode ser antes do merge.
2. Em Authentication > URL Configuration, confira se `https://termine-seus-estudos.vercel.app/recuperar-senha` está em Redirect URLs.
3. Faça o merge do PR. A Vercel publica a `main` em produção.
4. Com um aluno de teste: envie um comprovante, aprove no painel e troque a senha pelo e-mail.

Consulta para achar matrículas com certificado ou link de prova preenchido, só leitura. Confira se cada linha foi mesmo preenchida pela equipe:

```sql
select id, profile_id, status, certificate_status, certificate_code, exam_url_override, created_at
from public.enrollments
where certificate_status <> 'not_started' or certificate_code <> '' or certificate_url <> '' or exam_url_override <> '';
```

## Testes

`tests/database-payments.test.mjs` aplica todas as migrações em um Postgres em memória (PGlite, só em desenvolvimento) e percorre Pix, recusa, Mercado Pago, link externo e tentativa de fraude. `tests/password-recovery.test.mjs` cobre o link de recuperação e os rótulos.

Não testado aqui: o banco real, o e-mail de recuperação real e as Edge Functions publicadas.
