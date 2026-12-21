# Checklist — domínio próprio

Hoje o site público de referência é `https://termine-seus-estudos.vercel.app/`. Faça esta troca só depois do domínio comprado e da sua revisão. Não use o projeto Supabase antigo `tolcsfxneewrxjoyweap`.

1. Na Vercel, abra o projeto e adicione o domínio próprio. Copie os registros DNS pedidos.
2. No provedor do domínio, crie esses registros e espere o SSL ficar ativo.
3. Atualize `VITE_SITE_URL` na Vercel para `https://seu-dominio`, sem barra no final, e faça redeploy. O build regrava canonical, `og:url`, `og:image`, `robots.txt` e `sitemap.xml`.
4. No painel admin, grave o mesmo endereço em `site_settings.site_url`.
5. No Supabase do projeto novo, em Authentication → URL Configuration, troque Site URL e Redirect URLs para o domínio próprio, incluindo `/recuperar-senha`.
6. Atualize o secret `SITE_URL` das Edge Functions e faça deploy de novo. As `back_urls` do Checkout Pro saem desse secret. A `notification_url` continua no projeto Supabase novo.
7. No Mercado Pago, confira se o webhook ainda aponta para `https://<project-ref-novo>.supabase.co/functions/v1/mp-webhook`.
8. Abra o domínio novo e confira `https://seu-dominio/robots.txt` e `https://seu-dominio/sitemap.xml`.
9. Compartilhe a home e confira o título, a descrição e a imagem 1200×630.
10. Quando houver IDs reais, cadastre GA4 e Meta Pixel em `site_settings` e verifique o domínio no Google Search Console e no Meta Business. Os scripts só carregam depois do consentimento de cookies.
