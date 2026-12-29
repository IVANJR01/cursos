# Página inicial mais curta (29/12/2026)

Medida em 375×740: de 11.919 px (16 telas) para 5.845 px (cerca de 8 telas).

Ordem: abertura, depoimentos (só com itens publicados no painel), como funciona, Ensino Médio, credenciamento, dúvidas.

- Retirados: ForYou, Benefits, Urgency e FinalCTA (repetiam outras seções; seguem no histórico do Git).
- Offer: sem os 3 passos (repetiam "Como funciona") e com um botão principal.
- Hero no celular e tablet: sem os dois blocos de etapa, que ficam só no computador. O telefone com a conversa voltou para o celular em 28/12 (23h02), a pedido.
- FAQ: de 9 para 6 perguntas; a conferência do pagamento foi para a resposta sobre valor.
- Menu: saiu "Benefícios"; as outras âncoras continuam.

No celular, os passos ficam lado a lado (pedido de 28/12, 21h54).

As fotos publicadas no painel (`SocialProof`) ficam depois da faixa de confiança.

O bloco "Escolha a etapa" saiu em 28/12 (22h44), a pedido. A escolha entre Fundamental e Médio fica em `/comecar` e nas páginas dos cursos; no computador, os dois blocos da abertura abrem a página de cada curso.

O formulário do fim da página saiu em 28/12 (22h56), a pedido: repetia o do botão "Falar com um consultor". O contato continua entrando no painel por esse botão, pela barra do celular e por `/comecar`.

## Velocidade (28/12, 23h)

Causa: os arquivos eram conferidos de novo a cada visita, tudo vinha em um arquivo só e as fontes vinham do Google.

- Arquivos em `/assets/` ficam guardados no aparelho (`vercel.json`); o nome muda a cada versão.
- Páginas internas só são baixadas ao abrir; React e Supabase em arquivos próprios.
- Fontes Inter e Sora em `src/assets/fonts` (licença OFL).
- Tela da marca enquanto carrega, no lugar da tela branca. Se um arquivo antigo sumir durante uma publicação, a página recarrega uma vez.
- Preço e forma de pagamento dos cursos são consultados ao mesmo tempo.
- Fotos novas das provas são salvas com até 720 px de largura; as antigas continuam do tamanho em que foram enviadas.
