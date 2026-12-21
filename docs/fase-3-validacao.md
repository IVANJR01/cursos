# Fase 3 — validação

Pare aqui. A Fase 4 (área do aluno) só começa depois da sua validação.

O projeto antigo `tolcsfxneewrxjoyweap` não foi alterado. As migrações abaixo são para o projeto **novo**.

## Banco e secrets

1. Rode, nesta ordem, no SQL Editor do projeto novo:
   - `supabase/migrations/20261221120000_fase1_schema.sql`
   - `supabase/migrations/20261221153000_fase2_presell.sql`
   - `supabase/migrations/20261221180000_fase3_checkout.sql`
2. No mesmo projeto, publique as funções:

```bash
supabase functions deploy create-mp-preference --project-ref SEU-PROJECT-REF
supabase functions deploy mp-webhook --project-ref SEU-PROJECT-REF --no-verify-jwt
```

3. Configure os secrets das funções. Não use prefixo `VITE_`:

```bash
supabase secrets set --project-ref SEU-PROJECT-REF \
  MP_ACCESS_TOKEN=SEU_ACCESS_TOKEN \
  MP_WEBHOOK_SECRET=SEU_SEGREDO_DO_WEBHOOK \
  SITE_URL=https://termine-seus-estudos.vercel.app
```

4. No painel do Mercado Pago, aponte o webhook para `https://SEU-PROJECT-REF.supabase.co/functions/v1/mp-webhook`.
5. Para liberar o checkout, no `site_settings` do projeto novo:
   - `price_cents` da oferta maior que zero
   - Pix: `pix_key` e `pix_recipient_name` preenchidos
   - Mercado Pago: `mercadopago_ready = true` e `MP_ACCESS_TOKEN` configurado

Status no banco, equivalentes aos nomes da Fase 3:
- `awaiting_payment` = `enrollments.status = 'aguardando_pagamento'`
- `pending` = `payments.status = 'pendente'`
- pagamento confirmado = `payments.status = 'confirmado'` e matrícula `ativa`

## Checklist

1. **Trava comercial.** Com `price_cents = 0`, ou sem Pix e sem `mercadopago_ready`, `/matricula/:slug` não mostra `R$ 0,00` nem botão de pagamento. O caminho é o formulário de atendimento.
2. **Preço adulterado.** No navegador, altere qualquer valor local antes de pagar. A preferência do Mercado Pago e o registro em `payments.amount_cents` devem continuar iguais a `offers.price_cents`.
3. **Matrícula única.** Inicie a matrícula, recarregue `/matricula/:slug` e inicie de novo. Deve existir uma única linha em `enrollments` para o mesmo aluno e curso, em `aguardando_pagamento`.
4. **Aceite.** Sem marcar termos e privacidade, a matrícula não começa. Com o aceite, surgem duas linhas em `consents` (`termos` e `privacidade`).
5. **Outro aluno.** Com a sessão do aluno B, `select` em `payments` e `enrollments` do aluno A volta vazio. `update` em `payments` do próprio aluno também falha: ele não marca `confirmado` nem troca `amount_cents`.
6. **Webhook idempotente.** Reenvie a mesma notificação aprovada para `mp-webhook`. Continua um pagamento `confirmado`, a matrícula permanece `ativa`, e `audit_logs` registra a transição sem criar outro pagamento. Uma matrícula `cancelada` ou `concluida` não é reaberta.
7. **Assinatura.** Com `MP_WEBHOOK_SECRET` configurado, uma chamada sem `x-signature` válida responde 401. O status gravado vem da consulta `GET /v1/payments/{id}` com `MP_ACCESS_TOKEN`, não do corpo recebido.
8. **Pix privado.** Com chave e nome preenchidos, a página mostra os dois. O comprovante aceita PDF, JPG, PNG ou WEBP até 10 MB e vai para o bucket privado `payment-proofs`, no caminho `userId/enrollmentId/arquivo`. Visitante anônimo não lê o arquivo. O pagamento nasce `provider = pix_manual` e `status = pendente`.
9. **Pix oculto.** Com `pix_key` ou `pix_recipient_name` vazios, a opção de Pix manual não aparece.
10. **CI.** O workflow `.github/workflows/ci.yml` roda `npm ci`, `typecheck`, `lint` e `build` em pull request e em push na `main`, sem secrets de produção.
