# Stripe no preparatório do Encceja

Tudo nasce desligado: o curso não está publicado e `site_settings.stripe_ready` é `false`.

- A Stripe só vale para cursos com `courses.is_exam_prep = true`. Eles não aceitam certificado anexado. Ensino Fundamental e Médio não usam a Stripe.
- O aluno paga na página da Stripe (`create-stripe-checkout`). Quem confirma é o aviso dela (`stripe-webhook`), nunca a volta para o site.
- Reembolso total muda só o pagamento. O acesso do aluno é decisão da equipe. Reembolso parcial não muda nada.
- As formas de pagamento (cartão, Pix, boleto) são as ativas no painel da Stripe. Não há parcelamento.
- Preço: tabela `offers`, `preparatorio-encceja-oferta` (R$ 550,00).

## Para testar

1. Rodar `supabase/migrations/20261229130000_stripe_encceja.sql` no projeto `jyxutxxdhmtphjdptkfd`.
2. Publicar as funções `create-stripe-checkout` e `stripe-webhook`, as duas com "Verify JWT with legacy secret" desligado: a primeira confere o login com `auth.getUser()`, a segunda confere a assinatura da Stripe. (Feito em 29/12/2026.)
3. Em Supabase > Edge Functions > Secrets: `STRIPE_SECRET_KEY` (de teste), `STRIPE_WEBHOOK_SECRET` e `SITE_URL`. O dono da conta cola as chaves.
4. Na Stripe, em modo de teste, criar o webhook para `https://jyxutxxdhmtphjdptkfd.supabase.co/functions/v1/stripe-webhook` com `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` e `charge.refunded`.
5. Ligar `stripe_ready` e publicar o curso só durante o teste.
6. A versão de teste da Vercel só abre o pagamento se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` valerem também para `Preview`. Voltar para só `Production` depois.
7. No fim: `stripe_ready = false`, `courses.published = false` e as variáveis só em `Production`.

Uma chave de produção (`sk_live_`) é recusada enquanto `STRIPE_ALLOW_LIVE` não for `true`. Só ligar com os repasses da conta liberados, o material do curso pronto e o sim do dono.
