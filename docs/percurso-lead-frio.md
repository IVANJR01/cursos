# Percurso do lead frio

`/comecar` faz quatro perguntas de um toque (até onde estudou, 18 anos, objetivo, preocupação), pede nome e WhatsApp e mostra o próximo passo.

| Resposta | Próximo passo |
| --- | --- |
| Terminou o Fundamental, com ou sem parte do Médio | Matrícula do Médio, se houver preço e pagamento ativos. Senão, WhatsApp ou aviso de contato |
| Não terminou o Fundamental | Orientação e atendimento. Nunca vai ao checkout |
| Não lembra | Atendimento. Nunca vai ao checkout |
| Menor de 18 anos | Orientação, sem pedir nome nem telefone |

- O contato é gravado por `register_lead`, com origem `percurso:objetivo:preocupação`. Não há migração.
- Os depoimentos vêm do Painel (autorizados e publicados). Sem nenhum, a seção não aparece.
- As regras estão em `src/lib/journey.ts` e os testes em `tests/journey.test.mjs`.
