# Fase 4 — validação

Pare aqui. A Fase 5 (painel admin) só começa depois da sua validação.

O projeto antigo `tolcsfxneewrxjoyweap` não foi alterado. Rode no projeto **novo**, depois das migrações das Fases 1, 2 e 3:

`supabase/migrations/20261221200000_fase4_aluno.sql`

## Checklist

1. **Acesso.** Sem login, `/aluno` manda para `/entrar`. Com conta de aluno, a área abre no celular e no computador. Sem matrícula, o início mostra o atalho para `/cursos`.
2. **Progresso.** Com matrícula `ativa`, abra `/aluno/cursos/:enrollmentId`, marque e desmarque uma aula. `lesson_progress` acompanha e `enrollments.progress_percent` é recalculado no banco.
3. **Conteúdo.** Vídeo só incorpora YouTube ou Vimeo. PDF e link só abrem endereço `http` ou `https`. Texto com HTML aparece escapado.
4. **Gabarito.** Antes de enviar, `assessment_paper` não devolve `correct_index`. Um `select` direto em `assessment_questions` com a sessão do aluno não retorna linhas. A nota só aparece depois de `submit_assessment`. Sem simulado cadastrado, a tela fica vazia e não inventa questões.
5. **Documentos.** Upload de PDF ou imagem até 10 MB vai para o bucket privado `student-documents`. A visualização usa URL assinada de 60 segundos. Documento `approved` não aceita reenvio. `rejected` mostra o motivo e permite reenviar. O aluno não consegue gravar `approved` no próprio documento.
6. **Prova.** Chame `exam_access` direto com a sessão do aluno antes do pagamento confirmado e da aprovação dos cinco documentos obrigatórios. A resposta vem `available: false`, com o que falta, e sem o link. Um `select` em `enrollments` ou `offers` não devolve `exam_url_override` nem `default_exam_url`. O link só sai com matrícula `ativa` ou `concluida`, pagamento confirmado e documentos aprovados.
7. **Isolamento.** Com dois alunos, cada sessão só lê as próprias matrículas, documentos, progresso, tentativas e pagamentos. O aluno não altera `enrollments.status`, `certificate_status`, `certificate_url` nem `exam_url_override`.
8. **WhatsApp e certificadora vazios.** Em `/aluno/suporte`, número vazio não abre `wa.me/`. Em `/aluno/certificado`, sem instituição cadastrada o texto permanece neutro.
9. **Financeiro.** `/aluno/financeiro` lista só os pagamentos da conta. Comprovante Pix abre por URL assinada. Retomar pagamento respeita a trava: sem preço ou meio configurado, a matrícula não mostra `R$ 0,00`.
10. **CI.** O check `CI / build` do PR da Fase 4 passa.
