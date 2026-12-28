# Visual do modelo — 28/12/2026

A página inicial segue o modelo aprovado: mesma ordem de seções, cores, fontes, botões, faixa de destaques e barra fixa no celular. Cursos, matrícula, login, senha, Área do Aluno e Painel usam o mesmo cabeçalho, botões e campos.

Matrícula, pagamento, painel e banco não mudaram. Não há migração nova.

## Diferenças em relação ao modelo

- Prova online, 85 questões, prazo de 7 dias e "instituição autorizada" só aparecem quando nome, CNPJ, ato e modalidade da instituição estão preenchidos no Painel. Sem isso, a seção fala de orientação e requisitos.
- "Validade nacional" não é afirmada pelo site.
- As histórias fictícias não entraram. A seção mostra os depoimentos reais publicados no Painel.
- O botão de matrícula aparece quando há preço e meio de pagamento. Sem isso, abre o atendimento.

As classes `btn-primary`, `btn-dark` e `field` (`src/index.css`) e a função `ctaClass` (`src/components/ui.tsx`) concentram a aparência de botões e campos.
