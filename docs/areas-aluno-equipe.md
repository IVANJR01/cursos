# Área do aluno e painel da equipe

| | Aluno | Equipe |
| --- | --- | --- |
| Entrada | `/entrar` | `/equipe` |
| Área | `/aluno` | `/admin` |

- O papel vem de `profiles.role`, no banco. Conta nova nasce como `aluno` e só um administrador muda o papel, em Equipe. A página de entrada não dá permissão.
- Conta da equipe em `/aluno` vê um aviso com o e-mail em uso. Aluno em `/admin` volta para `/aluno`.
- `/admin/guia` explica cada etapa. `/admin/simulador` calcula o resultado do mês; os valores ficam só no navegador.
- Taxas e planos do simulador são de dezembro de 2026 e ficam em `src/lib/costSimulator.ts`.
