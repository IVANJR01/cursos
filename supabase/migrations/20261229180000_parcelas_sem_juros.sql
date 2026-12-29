-- Quantas parcelas o site anuncia como sem juros. Começa em 0: só muda depois de conferir na página real
-- do Mercado Pago, para o site nunca prometer uma condição que o aluno não vai encontrar.
begin;

alter table public.site_settings add column if not exists mercadopago_interest_free smallint not null default 0
  check (mercadopago_interest_free between 0 and 12);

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
          'public_config', jsonb_build_object('environment', 'production', 'readiness', true, 'interest_free',
            coalesce((select s.mercadopago_interest_free from public.site_settings s where s.id = 1), 0)),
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

commit;
