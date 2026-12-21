# Fase 7 — formas de pagamento no admin

Pare aqui. Não faça merge deste PR sem revisão. Não aplique esta migração em produção a partir deste trabalho.

Os projetos `tolcsfxneewrxjoyweap` e `bwqfcnrqbaisnhiyhzht` não foram lidos nem alterados. Mercado Pago API, as Edge Functions `create-mp-preference` e `mp-webhook`, e os secrets `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` continuam pausados.

## Arquivos criados

- `supabase/migrations/20261221230000_fase7_payment_methods.sql`
- `src/pages/admin/AdminPayments.tsx`
- `src/lib/paymentMethods.ts`
- `tests/payments.test.mjs`
- `docs/fase-7-pagamentos-admin.md`

## Arquivos alterados

- `src/lib/safeContent.ts` — `safeCheckoutUrl` só aceita `https://` e recusa `javascript:` e `http://`; `publicConfigHasSecretKeys` recusa nomes de campo secreto.
- `src/lib/checkout.ts` — regra de exibição: preço maior que zero e lista de meios não vazia.
- `src/pages/Enroll.tsx` — checkout lê `get_checkout_payment_methods`.
- `src/pages/student/StudentFinance.tsx` — aviso de que voltar do link externo não aprova a matrícula.
- `src/pages/admin/AdminFinance.tsx` — aprova ou recusa Pix manual e link externo.
- `src/pages/admin/AdminSettings.tsx` e `src/pages/admin/AdminShell.tsx` — atalho e menu Pagamentos.
- `src/pages/AdminArea.tsx` — rota `/admin/pagamentos`.
- `README.md` e `docs/guia-deploy-supabase-vercel.md` — a migração da Fase 7 entra na ordem, depois do merge.

## Aplicar o SQL, só depois do merge

Rode **somente** no projeto novo `jyxutxxdhmtphjdptkfd`, no SQL Editor, depois das seis migrações já aplicadas:

`supabase/migrations/20261221230000_fase7_payment_methods.sql`

Não execute de novo as migrações das Fases 1 a 6. Não rode este arquivo em outro projeto. Não publique Edge Function e não grave secret neste passo.

## Reserva e migração do Pix atual

Enquanto `public.payment_methods` estiver vazia, o checkout continua usando `site_settings.pix_key`, `site_settings.pix_recipient_name` e `site_settings.mercadopago_ready`.

Quando a primeira forma for salva, o checkout passa a usar só a tabela nova. Para migrar um Pix já preenchido, cadastre em `/admin/pagamentos` um Pix manual com a mesma chave e o mesmo recebedor, e ative. `mercadopago_ready` só deve ser ligado depois, quando os secrets e as funções estiverem configurados de propósito.

SQL opcional, só no projeto novo e só se a chave e o recebedor já existirem:

```sql
insert into public.payment_methods (
  name, method_type, public_config, is_active, sort_order
)
select
  'Pix manual',
  'pix_manual',
  jsonb_build_object(
    'pix_key', s.pix_key,
    'pix_recipient_name', s.pix_recipient_name
  ),
  true,
  0
from public.site_settings s
where s.id = 1
  and length(trim(s.pix_key)) > 0
  and length(trim(s.pix_recipient_name)) > 0
  and not exists (select 1 from public.payment_methods);
```

## Checklist manual — computador e celular

1. Admin abre `/admin/pagamentos`, cria, edita, pausa, reordena e exclui com confirmação. O menu Pagamentos aparece. `/admin/configuracoes` e `/admin/financeiro` têm o atalho.
2. Conta `aluno` não entra em `/admin/pagamentos`. Conta `atendente` vê o painel, mas a tela recusa a gestão e as RPCs `admin_list_payment_methods`, `admin_save_payment_method`, `admin_toggle_payment_method` e `admin_delete_payment_method` falham.
3. Link `http://...` e `javascript:...` são recusados no formulário e na RPC. Só `https://` grava.
4. Campo com `access_token`, `api_key`, `secret_key`, `webhook_secret`, `client_secret` ou `service_role` é recusado. A tela avisa que esses valores ficam só em Supabase Secrets.
5. No checkout, aluno abre um link externo: o pagamento nasce `pendente`. Voltar do link não muda para pago e não libera `exam_access`.
6. Em `/admin/financeiro`, aprovar esse pendente deixa a matrícula `ativa`. Com documentos aprovados e link da prova configurado, `exam_access` devolve o link. Recusar exige motivo, grava auditoria e devolve a matrícula para `aguardando_pagamento` quando ela estava em análise. `exam_access` continua bloqueado.
7. Preço `R$ 0,00` ou lista vazia de meios ativos esconde o checkout e manda o aluno ao atendimento / WhatsApp.
8. Pix manual continua mostrando a chave com segurança e envia comprovante ao bucket privado `payment-proofs`. Mercado Pago API permanece oculto enquanto não estiver pronto e ativo.
