# Painel da equipe enxuto

Menu: Hoje, Contatos, Alunos, Dinheiro e Ajustes. Nenhuma migração e nenhum dado apagado.

- Hoje: tarefas pendentes, o que falta para vender (só administrador) e resultado.
- Contatos: uma lista só, no lugar do quadro mais tabela.
- Alunos: ficha com financeiro, documentos, prova e certificado em blocos separados. `/admin/documentos` leva para cá.
- Dinheiro: pagamentos com nome do aluno, formas de receber e simulador.
- Ajustes: cursos e preço em reais, dados do site, depoimentos, equipe e ajuda. Itens técnicos ficam em "Avançado".
- Módulo, aula e simulado agora têm a opção "Visível para o aluno". Antes nasciam escondidos e não havia como publicar pela tela.
- Dados do site e cursos só gravam depois de carregar os valores atuais, para não apagar o que já existe.

## Certificado anexado

A equipe anexa na ficha do aluno o arquivo emitido pela instituição; o aluno abre em `/aluno/certificado`. Bucket privado `certificates`, link de 60 segundos, registro no histórico de alterações.

Antes de publicar, execute `supabase/migrations/20261228220000_certificado_anexo.sql` no Supabase. Sem ele, o resto do painel funciona, mas o anexo não.
