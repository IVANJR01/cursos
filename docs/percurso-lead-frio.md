# Percurso do lead frio

`/comecar` faz cinco perguntas de um toque (até onde estudou, 18 anos, objetivo, preocupação, se está pronto para a prova), mostra o valor do caminho escolhido, pede nome e WhatsApp e mostra o próximo passo.

| Resposta | Próximo passo |
| --- | --- |
| Terminou o Fundamental, com ou sem parte do Médio | Matrícula do Médio, se houver preço e pagamento ativos. Senão, WhatsApp ou aviso de contato |
| Não terminou o Fundamental | Orientação e atendimento. Nunca vai ao checkout |
| Não lembra | Atendimento. Nunca vai ao checkout |
| Menor de 18 anos | Orientação, sem pedir nome nem telefone |

- O contato é gravado por `register_lead`, com origem `percurso:objetivo:preocupação:preparo`. Não há migração.
- Os depoimentos vêm do Painel (autorizados e publicados). Sem nenhum, a seção não aparece.
- As regras estão em `src/lib/journey.ts` e os testes em `tests/journey.test.mjs`.
- Os dois caminhos (fazer a prova, ou estudar e fazer a prova) têm prova. Não há caminho sem prova.
- Os valores ficam em `VALORES`, em `src/lib/journey.ts`, em centavos. Sem os dois, a tela de valores é pulada. Quem não terminou o Fundamental não vê valor.
- Quem responde "Ainda não sei" vê os dois valores lado a lado e pode escolher ou decidir depois.
