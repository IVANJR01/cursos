# Credenciamento e Transparência

Bloco público na home e campos no `/admin/configuracoes` para exibir dados verdadeiros da instituição certificadora autorizada e, opcionalmente, comprovantes institucionais já anonimizados.

## Travas

- Não altere as 7 migrações anteriores.
- Rode a migração nova só em `jyxutxxdhmtphjdptkfd`:
  - `supabase/migrations/20261221240000_credenciamento_transparencia.sql`
- Não execute em `tolcsfxneewrxjoyweap` nem em `bwqfcnrqbaisnhiyhzht`.
- Não publique CPF, RG, telefone, e-mail, endereço, dados bancários ou nome completo de aluno.
- Prints crus de WhatsApp com dados pessoais **não** entram na galeria. O admin precisa borrar/tratar antes do upload.
- Stripe e Mercado Pago API continuam pausados neste PR.

## O que muda no painel

Em `/admin/configuracoes`:

1. Razão social, CNPJ, modalidade e ato/portaria.
2. Links `https://` de consulta da autorização e do certificado.
3. Texto curto da seção na home.
4. Upload de comprovantes JPG/PNG/WEBP (até 5 MB) com confirmação obrigatória de anonimização e opção de publicar.

A home só mostra o bloco quando razão social, CNPJ, modalidade e ato estão preenchidos. A galeria só lista comprovantes com `is_published` e `anonymized_confirmed`.

## Como conferir

```bash
npm test
npm run typecheck
npm run build
```

No celular (`360px`–`430px`): sem rolagem horizontal; bloco `#credenciamento` legível; galeria empilhada; trava de `R$ 0,00` intacta enquanto preço ou meio de pagamento não estiverem ativos.
