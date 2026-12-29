-- Parcelamento pelo Mercado Pago no curso preparatório (is_exam_prep), ao lado da Stripe.
-- Idempotente. Nasce DESLIGADO: mercadopago_prep_ready = false.
-- A chave é separada de mercadopago_ready de propósito: ligar aqui não abre a venda de nenhum outro curso.
begin;

alter table public.site_settings add column if not exists mercadopago_prep_ready boolean not null default false;

create or replace function private.mercadopago_prep_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.mercadopago_prep_ready from public.site_settings s where s.id = 1), false);
$$;
revoke all on function private.mercadopago_prep_ready() from public;

create or replace function public.get_checkout_payment_methods(p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.site_settings;
  v_methods jsonb := '[]'::jsonb;
  v_pix boolean;
begin
  if p_course_id is null then
    return jsonb_build_object('methods', '[]'::jsonb, 'fallback', false);
  end if;

  -- Curso preparatório: Stripe à vista e, se ligado, Mercado Pago para parcelar.
  if private.is_exam_prep(p_course_id) then
    if private.stripe_ready() then
      v_methods := jsonb_build_array(jsonb_build_object(
        'id', null,
        'name', 'Cartão ou Pix',
        'method_type', 'stripe_checkout',
        'provider_name', 'Stripe',
        'description', null,
        'instructions', 'Você paga na página segura da Stripe. A confirmação é automática.',
        'button_label', 'Pagar agora',
        'public_config', '{}'::jsonb,
        'supports_installments', false,
        'max_installments', null,
        'course_id', p_course_id,
        'sort_order', 0,
        'ready', true,
        'status_badge', 'ativa'
      ));
      if private.mercadopago_prep_ready() then
        v_methods := v_methods || jsonb_build_array(jsonb_build_object(
          'id', null,
          'name', 'Parcelar no cartão',
          'method_type', 'mercadopago_api',
          'provider_name', 'Mercado Pago',
          'description', null,
          'instructions', null,
          'button_label', null,
          'public_config', jsonb_build_object('environment', 'production', 'readiness', true, 'interest_free', 2),
          'supports_installments', true,
          'max_installments', 12,
          'course_id', p_course_id,
          'sort_order', 1,
          'ready', true,
          'status_badge', 'ativa'
        ));
      end if;
    end if;
    return jsonb_build_object('methods', v_methods, 'fallback', false);
  end if;

  if private.payment_methods_configured() then
    select coalesce(jsonb_agg(private.payment_method_public_row(m, false) order by m.sort_order, m.created_at), '[]'::jsonb)
      into v_methods
    from public.payment_methods m
    where m.is_active
      and (m.course_id is null or m.course_id = p_course_id)
      and private.payment_method_is_ready(m);

    return jsonb_build_object('methods', coalesce(v_methods, '[]'::jsonb), 'fallback', false);
  end if;

  select * into v_settings from public.site_settings s where s.id = 1;
  v_pix := length(trim(coalesce(v_settings.pix_key, ''))) > 0
    and length(trim(coalesce(v_settings.pix_recipient_name, ''))) > 0;

  if v_pix then
    v_methods := v_methods || jsonb_build_array(jsonb_build_object(
      'id', null,
      'name', 'Pix manual',
      'method_type', 'pix_manual',
      'provider_name', null,
      'description', 'Pagamento por Pix, com conferência da equipe.',
      'instructions', 'Pague o valor da oferta e envie o comprovante. A matrícula só é liberada depois da conferência.',
      'button_label', 'Já paguei, enviar comprovante',
      'public_config', jsonb_build_object(
        'pix_key', v_settings.pix_key,
        'pix_recipient_name', v_settings.pix_recipient_name
      ),
      'supports_installments', false,
      'max_installments', null,
      'course_id', null,
      'sort_order', 0,
      'ready', true,
      'status_badge', 'ativa',
      'fallback', true
    ));
  end if;

  if coalesce(v_settings.mercadopago_ready, false) then
    v_methods := v_methods || jsonb_build_array(jsonb_build_object(
      'id', null,
      'name', 'Mercado Pago',
      'method_type', 'mercadopago_api',
      'provider_name', 'Mercado Pago',
      'description', 'Checkout automático, quando o servidor estiver configurado.',
      'instructions', 'A confirmação oficial chega pelo Mercado Pago.',
      'button_label', 'Pagar com Mercado Pago',
      'public_config', jsonb_build_object('environment', 'production', 'readiness', true),
      'supports_installments', true,
      'max_installments', null,
      'course_id', null,
      'sort_order', 1,
      'ready', true,
      'status_badge', 'ativa',
      'fallback', true
    ));
  end if;

  return jsonb_build_object('methods', v_methods, 'fallback', true);
end;
$$;

-- Igual à versão anterior, agora registrando reembolso e contestação de pagamento já confirmado.
create or replace function public.apply_mercadopago_payment(
  p_mp_payment_id text,
  p_external_reference text,
  p_status text,
  p_amount_cents integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments;
  v_enrollment public.enrollments;
  v_offer public.offers;
  v_next public.payment_status;
begin
  if p_mp_payment_id is null or length(trim(p_mp_payment_id)) = 0 then
    raise exception 'Pagamento sem identificador';
  end if;

  select * into v_payment
  from public.payments p
  where p.mp_payment_id = p_mp_payment_id
     or (p.external_reference = p_external_reference and p.provider = 'mercadopago')
  order by case when p.mp_payment_id = p_mp_payment_id then 0 else 1 end, p.created_at desc
  limit 1;

  if v_payment.id is null then
    return jsonb_build_object('applied', false, 'reason', 'payment_not_found');
  end if;

  select * into v_enrollment from public.enrollments e where e.id = v_payment.enrollment_id;
  select * into v_offer from public.offers o where o.id = v_enrollment.offer_id;

  -- Reembolso ou contestação do mesmo pagamento muda só o financeiro. O acesso do aluno é decisão da equipe.
  if v_payment.status = 'confirmado' and p_status in ('refunded', 'charged_back')
     and v_payment.mp_payment_id = p_mp_payment_id then
    update public.payments set status = 'estornado', updated_at = now() where id = v_payment.id;
    insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
    values (null, 'mp_payment_estornado', 'payments', v_payment.id::text,
      jsonb_build_object('mp_payment_id', p_mp_payment_id, 'mp_status', p_status));
    return jsonb_build_object('applied', true, 'payment_id', v_payment.id, 'status', 'estornado');
  end if;

  if v_payment.status in ('confirmado', 'estornado') then
    return jsonb_build_object('applied', false, 'reason', 'already_final', 'payment_id', v_payment.id);
  end if;
  if v_enrollment.status in ('cancelada', 'concluida') then
    return jsonb_build_object('applied', false, 'reason', 'enrollment_closed', 'payment_id', v_payment.id);
  end if;

  if p_status = 'approved' then
    if p_amount_cents is distinct from v_offer.price_cents or v_offer.price_cents <= 0 then
      insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
      values (null, 'mp_amount_mismatch', 'payments', v_payment.id::text,
        jsonb_build_object('expected', v_offer.price_cents, 'received', p_amount_cents, 'mp_payment_id', p_mp_payment_id));
      return jsonb_build_object('applied', false, 'reason', 'amount_mismatch');
    end if;
    v_next := 'confirmado';
  elsif p_status in ('rejected', 'cancelled') then
    v_next := 'recusado';
  elsif p_status = 'refunded' then
    v_next := 'estornado';
  else
    v_next := 'pendente';
  end if;

  update public.payments
  set status = v_next,
      mp_payment_id = p_mp_payment_id,
      amount_cents = v_offer.price_cents,
      confirmed_at = case when v_next = 'confirmado' then now() else confirmed_at end,
      updated_at = now()
  where id = v_payment.id
    and status not in ('confirmado', 'estornado');

  if v_next = 'confirmado' and v_enrollment.status not in ('ativa', 'concluida', 'cancelada') then
    update public.enrollments
    set status = 'ativa', updated_at = now()
    where id = v_enrollment.id;
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, payload)
  values (
    null,
    'mp_payment_' || v_next::text,
    'payments',
    v_payment.id::text,
    jsonb_build_object('mp_payment_id', p_mp_payment_id, 'mp_status', p_status, 'enrollment_id', v_enrollment.id)
  );

  return jsonb_build_object('applied', true, 'payment_id', v_payment.id, 'status', v_next);
end;
$$;

revoke all on function public.apply_mercadopago_payment(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.apply_mercadopago_payment(text, text, text, integer) to service_role;

commit;
