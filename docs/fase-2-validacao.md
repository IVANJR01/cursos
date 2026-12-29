# Fase 2 — validação

Pare aqui. A Fase 3 (matrícula e checkout) só começa depois da sua validação.

O projeto antigo `tolcsfxneewrxjoyweap` não foi alterado. O projeto novo ainda não estava acessível nesta sessão, e o project ref não foi informado.

## Antes de testar

1. No SQL Editor do projeto **novo**, rode `supabase/migrations/20261221120000_fase1_schema.sql` se ainda não rodou.
2. Em seguida rode `supabase/migrations/20261221153000_fase2_presell.sql`.
3. Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_SITE_URL` e faça redeploy.
4. Não rode o schema legado do zip.

## Checklist

1. **Mobile e desktop.** Abra `/` em largura de celular e de desktop. Hero, benefícios, etapas, como funciona, urgência, FAQ, CTA final e botão de atendimento aparecem. A seção de depoimentos fica oculta enquanto não houver depoimento publicado com consentimento.
2. **UTMs.** Entre em `/?utm_source=teste&utm_medium=cpc&utm_campaign=fase2&fbclid=abc&gclid=xyz`. Depois navegue para `/cursos/ensino-medio` e `/matricula/ensino-medio`. No console, `sessionStorage.getItem('tse-attribution')` mantém os mesmos valores.
3. **Lead anônimo.** Envie o formulário do botão “Falar com um consultor” sem login. A linha deve existir em `leads` para a equipe, com etapa, `course_slug` e UTMs. Com a chave pública e sem login, `select` em `leads` deve falhar ou voltar vazio.
4. **WhatsApp vazio.** Com `site_settings.whatsapp_number` vazio, o formulário grava o lead e mostra “Atendimento registrado”, sem abrir `wa.me/`.
5. **Instituição vazia.** Com nome, CNPJ, ato ou modalidade vazios, a home não mostra CNPJ fictício nem promete certificado garantido, 24h ou aprovação automática.
6. **Preço zero.** Com `offers.price_cents = 0` ou sem Pix/cartão configurado, `/`, `/cursos` e `/cursos/:slug` não mostram `R$ 0,00` nem checkout. O CTA vai para o formulário.
7. **Depoimentos.** Sem registros `is_published = true` e `consent_granted = true`, a seção `#depoimentos` não aparece e não há nomes inventados.
8. **Cookies.** Antes de escolher, a rede não deve carregar `googletagmanager.com` nem `connect.facebook.net`. “Só essenciais” também não carrega. Analytics só carrega GA4 se o ID existir e Analytics for aceito. Marketing só carrega o Pixel se o ID existir e Marketing for aceito. A escolha fica em `localStorage` (`tse-cookie-consent`) e gera linha em `consents` via `record_cookie_consent`.
9. **Open Graph.** No HTML de `/`, confira `description`, `og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `twitter:card`, `theme-color` e `canonical`. `public/og-image.png` deve responder 1200×630. ` /robots.txt` bloqueia `/admin` e `/aluno`. `/sitemap.xml` lista as rotas públicas.
10. **Leitura pública.** Visitante anônimo lê `site_settings`, cursos publicados e depoimentos publicados. Não lê `payment_settings`, `leads` nem `consents`.

## Imagem de compartilhamento

Arquivo final: `public/og-image.png`, 1200×630. As meta tags apontam para `https://termine-seus-estudos.vercel.app/og-image.png`. Se o domínio mudar, atualize `index.html`, `robots.txt` e `sitemap.xml`.
