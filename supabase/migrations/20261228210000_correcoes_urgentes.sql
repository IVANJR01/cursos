-- Correções urgentes: registro do pagamento, matrícula forjada e textos dos cursos.
-- Pode ser executada mais de uma vez. Não altera pagamentos nem matrículas existentes.
-- Projeto: jyxutxxdhmtphjdptkfd. Execute depois das oito migrações anteriores.

begin;

-- 1. Pagamento
-- A proteção da Fase 4 olhava só para quem está logado. Dentro de submit_pix_proof,
-- start_external_payment e apply_mercadopago_payment quem está logado é o aluno (ou
-- ninguém, no webhook), e a mudança de status legítima também era barrada.
-- Esta função não é security definer: em um acesso direto, current_user é anon ou
-- authenticated; dentro das funções do sistema, é o dono delas, que já validou tudo.
create or replace function private.protect_enrollment_student_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') or private.is_staff() then
    return new;
  end if;
  if new.status is distinct from old.status
     or new.exam_url_override is distinct from old.exam_url_override
     or new.certificate_status is distinct from old.certificate_status
     or new.certificate_code is distinct from old.certificate_code
     or new.certificate_url is distinct from old.certificate_url
     or new.profile_id is distinct from old.profile_id
     or new.course_id is distinct from old.course_id
     or new.offer_id is distinct from old.offer_id then
    raise exception 'Estes campos da matrícula só a equipe altera';
  end if;
  return new;
end;
$$;

-- Só o webhook, com service_role, confirma pagamento do Mercado Pago.
revoke all on function public.apply_mercadopago_payment(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.apply_mercadopago_payment(text, text, text, integer) to service_role;

-- 2. Matrícula
-- O site cria matrícula só por start_enrollment. O insert direto permitia gravar
-- certificado e link de prova na própria matrícula.
drop policy if exists enrollments_insert_own on public.enrollments;
revoke insert on table public.enrollments from anon, authenticated;

-- 3. Textos dos cursos, somente se ainda forem os do cadastro inicial.
update public.courses
set summary = 'Orientação para concluir o Ensino Fundamental. Fale com a equipe para conhecer os requisitos e as condições.'
where slug = 'ensino-fundamental'
  and summary = 'Orientação para conclusão do Ensino Fundamental. Valores e condições são informados no atendimento enquanto a oferta não estiver configurada.';

update public.courses
set summary = 'Orientação para concluir o Ensino Médio. Fale com a equipe para conhecer os requisitos e as condições.'
where slug = 'ensino-medio'
  and summary = 'Orientação para conclusão do Ensino Médio. O checkout só aparece quando houver preço e meio de pagamento configurados.';

commit;
