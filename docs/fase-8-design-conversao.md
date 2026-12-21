# Fase 8 — design, velocidade no celular e conversão da matrícula

Pare aqui. Não faça merge deste PR sem revisão. Este trabalho não altera o banco de produção e não edita as 7 migrações existentes.

Os projetos `tolcsfxneewrxjoyweap` e `bwqfcnrqbaisnhiyhzht` não foram lidos nem alterados. Stripe e Mercado Pago API continuam sem ativação nova. Nenhum secret entra em código de cliente ou em variável `VITE_`.

## O que mudou por tela

### Sistema visual
Paleta `#071426`, `#1769FF`, `#FFC928` com texto `#071426` no amarelo, `#FFFFFF` e `#F3F5F9`. Títulos fluidos com `clamp`, cards `rounded-2xl`, sombra leve, degradê curto no hero. Animações pesadas de flutuação, brilho e marquee saíram. Transições ficam entre 150 e 220 ms e respeitam `prefers-reduced-motion`. No celular, inputs ficam em 16 px e botões com altura mínima de 48 a 52 px. Há skeleton leve para configurações, cursos e meios de pagamento.

### Home `/`
O conteúdo continua vindo do Supabase (`site_settings`, cursos, depoimentos publicados). SEO, Open Graph e o aviso LGPD permanecem. O header ficou mais limpo. O hero fala de Ensino Fundamental e Ensino Médio e mostra dois cards clicáveis. O Fundamental só exibe preço real se `price_cents > 0` e houver meio ativo; senão aparece o selo **Consulte condições**. O Médio pode usar o rótulo editorial **Mais procurado**, sem contagem de vendas. O CTA amarelo vai para `/matricula/:slug` quando preço e pagamento estão ativos; senão abre o drawer de atendimento. **Tirar dúvida no WhatsApp** abre o microformulário antes, para o lead ser gravado. Selos só repetem fatos: WhatsApp só se o número existir, instituição certificadora só se estiver preenchida. Como funciona tem 4 passos até a liberação da prova e o acompanhamento do certificado. Há seção de objeções e FAQ acessível. O CTA final usa fundo `#071426`. No celular, a barra fixa aparece depois do hero, com preço só se ativo e um botão de conversão. O botão flutuante sobe para não cobrir a barra nem disputa o aviso de cookies, que continua no topo.

### Drawer de atendimento
Campos obrigatórios: nome completo, WhatsApp no formato `(DD) 9XXXX-XXXX` e etapa Fundamental ou Médio. A gravação usa `register_lead` e reaproveita `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid` e `gclid`. Se `whatsapp_number` existir, a confirmação oferece o WhatsApp com a mensagem `Olá! Me chamo {nome}, tenho interesse no {etapa} e gostaria de concluir minha matrícula.` Se o número estiver vazio, a tela confirma que o pedido foi salvo e não mostra link quebrado.

### Checkout `/matricula/:slug`
Layout focado: marca, **Ambiente protegido** e **Precisa de ajuda? WhatsApp**. Sem menu de fuga durante o pagamento. No computador, duas colunas com resumo fixo. No celular, resumo compacto expansível. Passos: 1 Seus dados, 2 Pagamento, 3 Comprovante e próximo passo. Cadastro e login ficam na mesma página, com padrão **Criar minha conta**, mantendo curso e UTMs. Se a confirmação de e-mail estiver ligada, aparece a tela com **Já confirmei, entrar** e WhatsApp. Os links de Termos e Privacidade abrem em outra aba para não apagar o formulário. Os meios vêm de `get_checkout_payment_methods`: Pix com botão copiar e upload `image/*,.pdf` via `submit_pix_proof`; link externo chama `start_external_payment`, abre `https` com `rel=noopener noreferrer`, informa pendência honesta e aceita comprovante na volta; WhatsApp manual leva curso e preço na mensagem. Se o preço não for maior que zero ou não houver meio ativo, só o microformulário aparece. Depois do comprovante ou do link externo, a lista mostra Pago/Enviado, Conferência, Envio de documentos e Prova, com **Ir para Minha Área do Aluno** e WhatsApp com identificador curto. Voltar de um link externo nunca aprova a matrícula.

### Admin
Em `/admin/leads` e `/admin/financeiro`, se o telefone for válido, há mensagens prontas para copiar ou abrir: boas-vindas ao lead, lembrete de pagamento, comprovante recebido com pedido de documentos, e comprovante recusado com instrução de reenvio. Permissões e RPCs não mudaram.

## Cliques até o pagamento

Antes, um caminho comum era: home → cursos → detalhe do curso → entrar → voltar à matrícula → iniciar → pagar. Isso passava de 6 cliques, sem contar o preenchimento.

Agora, com preço e meio ativos: card ou CTA da home → `/matricula/:slug` → criar conta na mesma página → aceitar termos → pagar. São cerca de 4 ações até o meio de pagamento. Sem preço ou meio ativo, o caminho é o microformulário, sem checkout e sem `R$ 0,00`.

## Checklist visual

### 360 px
- Sem rolagem horizontal.
- Inputs com 16 px; botões com pelo menos 48 px, preferindo 52 px.
- Cards da home empilhados; barra fixa só depois do hero.
- Botão flutuante acima da barra fixa.
- Aviso de cookies no topo, sem cobrir o CTA do hero.
- Checkout com resumo expansível e stepper legível.

### 768 px
- Header limpo; cards da home em duas colunas quando couber.
- FAQ e objeções em leitura confortável.
- Checkout ainda em coluna única, com resumo compacto.
- Drawer de atendimento centralizado ou em folha inferior, sem cortar o teclado.

### 1440 px
- Hero com título fluido, sem texto estourado.
- Checkout em duas colunas, resumo fixo à direita.
- CTA final em `#071426` com botão amarelo e texto `#071426`.
- Contraste AA: texto navy no amarelo, texto claro no navy, links azuis sobre fundo claro.

## Confirmação de e-mail no Supabase

A confirmação de e-mail é opcional e continua sendo uma configuração do projeto Supabase, não deste frontend. Se estiver desligada, **Criar minha conta** já entra na matrícula. Se estiver ligada, a pessoa vê a tela de confirmação, usa **Já confirmei, entrar** e só então segue. Este PR não altera essa configuração e não mexe no banco.

## Sugestão separada, se o banco ainda não tiver os dados

Nada abaixo foi aplicado. Só vale depois de revisão, no projeto novo, nunca nos projetos bloqueados:

- Preencher `site_settings.whatsapp_number` para o botão de WhatsApp aparecer depois do lead.
- Publicar preço `price_cents > 0` e pelo menos um meio ativo em Pagamentos, senão o checkout permanece oculto.
- Preencher nome, CNPJ, ato e modalidade da instituição só quando os dados oficiais existirem.
- A confirmação de e-mail, se desejada, liga-se no painel de Auth do Supabase.

## Como conferir

```bash
npm test
npm run typecheck
npm run build
```
