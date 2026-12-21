# Fase 5 — validação

Pare aqui. A Fase 6 (QA, segurança, performance e domínio) só começa depois da sua validação.

O projeto antigo `tolcsfxneewrxjoyweap` não foi alterado. No projeto **novo**, rode nesta ordem:

1. `supabase/migrations/20261221120000_fase1_schema.sql`
2. `supabase/migrations/20261221153000_fase2_presell.sql`
3. `supabase/migrations/20261221180000_fase3_checkout.sql`
4. `supabase/migrations/20261221200000_fase4_aluno.sql`
5. `supabase/migrations/20261221210000_fase5_admin.sql`

## Checklist

1. **Acesso.** Conta `aluno` em `/admin` volta para `/aluno`. Sem login, `/admin` vai para `/entrar`. Conta inativa não entra no painel.
2. **Atendente.** Abre leads, matrículas, financeiro, documentos e cursos. Em `/admin/configuracoes`, `/admin/equipe` e `/admin/auditoria` a tela recusa a alteração. A RPC `admin_save_settings`, `admin_set_profile_access` e a leitura de `audit_logs` falham para atendente. Atendente não grava preço em `offers`.
3. **Documentos e Pix.** Em `/admin/documentos` e `/admin/financeiro`, o arquivo abre só por URL assinada de 60 segundos, sem link público.
4. **Reflexo na prova.** Aprovar o Pix manual e os cinco documentos obrigatórios faz `exam_access` da matrícula ativa devolver o link, se ele estiver configurado. Recusar um documento obrigatório volta a bloquear a RPC.
5. **Preço.** No construtor, oferta com `price_cents <= 0` mostra o aviso e o checkout público continua bloqueado, sem `R$ 0,00`.
6. **Configurações.** Admin altera `site_settings` pela RPC. WhatsApp, certificadora ou Pix em branco geram alerta. Atendente não lê a chave Pix.
7. **Último admin.** Tentar rebaixar ou desativar o único admin ativo falha, inclusive pela RPC `admin_set_profile_access`.
8. **Auditoria.** `/admin/auditoria` só lê. `update` ou `delete` em `audit_logs` falha.
9. **Painel.** KPIs, filtros de período e estados vazios aparecem no celular e no computador. CSV de pagamentos prefixa célula que começa com `=`, `+`, `-` ou `@`.
10. **CI.** O check `CI / build` do PR da Fase 5 passa.
