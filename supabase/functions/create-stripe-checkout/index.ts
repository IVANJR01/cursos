import { corsHeaders } from '../_shared/cors.ts'
import { serviceClient, userClient } from '../_shared/admin.ts'
import { checkoutParams, intentId, sessionResult, stripeKeyAllowed, stripeRequest, type StripeSession } from '../_shared/stripe.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)

  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Não autenticado' }, 401)
  const { data: userData, error: userError } = await userClient(authHeader).auth.getUser(token)
  const user = userData.user
  if (userError || !user) return json({ error: 'Não autenticado' }, 401)

  let enrollmentId = ''
  try {
    enrollmentId = String((await req.json())?.enrollment_id ?? '')
  } catch {
    return json({ error: 'Pedido inválido' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(enrollmentId)) return json({ error: 'Matrícula obrigatória' }, 400)

  const key = Deno.env.get('STRIPE_SECRET_KEY') ?? ''
  const siteUrl = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '')
  if (!siteUrl || !stripeKeyAllowed(key, Deno.env.get('STRIPE_ALLOW_LIVE') === 'true')) {
    return json({ error: 'Pagamento ainda não configurado' }, 503)
  }

  const admin = serviceClient()
  // O banco confere dono, curso, oferta e situação, e devolve sempre o mesmo pagamento pendente.
  const prepare = () => admin.rpc('prepare_stripe_payment', { p_enrollment_id: enrollmentId, p_profile_id: user.id })
  const settle = (paymentId: string, session: StripeSession, result: string) => admin.rpc('apply_stripe_payment', {
    p_payment_id: paymentId,
    p_session_id: session.id,
    p_payment_intent_id: intentId(session),
    p_result: result,
    p_amount_cents: session.amount_total ?? 0,
    p_currency: session.currency ?? '',
  })

  let { data: payment, error } = await prepare()
  if (error || !payment?.payment_id) return json({ error: 'Esta matrícula não pode ser paga agora' }, 409)

  if (payment.session_id) {
    const current = await stripeRequest<StripeSession>(key, `checkout/sessions/${encodeURIComponent(payment.session_id)}`)
    if (!current.ok) return json({ error: 'Não foi possível consultar a Stripe' }, 502)
    // Páginas abertas antes de 29/12/2026 11h40 ainda mostram a descrição antiga: fecha e abre outra.
    // Elas valem 24 horas, então a conferência da data pode sair do código depois de 30/12/2026.
    if (current.data.status === 'open' && current.data.url && !payment.price_changed && (current.data.created ?? 0) >= 1798555200) {
      return json({ checkout_url: current.data.url, payment_id: payment.payment_id })
    }
    if (current.data.status === 'complete') {
      await settle(payment.payment_id, current.data, sessionResult(current.data))
      return json({ error: 'Este pagamento já foi enviado e está em conferência' }, 409)
    }
    if (current.data.status === 'open') {
      const closed = await stripeRequest(key, `checkout/sessions/${encodeURIComponent(payment.session_id)}/expire`, { form: {} })
      if (!closed.ok) return json({ error: 'Não foi possível atualizar o pagamento' }, 502)
    }
    const { error: settleError } = await settle(payment.payment_id, current.data, 'failed')
    if (settleError) return json({ error: 'Não foi possível atualizar o pagamento' }, 500)
    const next = await prepare()
    payment = next.data
    error = next.error
    if (error || !payment?.payment_id || payment.session_id) return json({ error: 'Tente de novo em instantes' }, 409)
  }

  const created = await stripeRequest<StripeSession>(key, 'checkout/sessions', {
    idempotencyKey: `checkout-${payment.payment_id}-${payment.amount_cents}`,
    form: checkoutParams({
      paymentId: payment.payment_id,
      enrollmentId,
      amountCents: payment.amount_cents,
      title: payment.title,
      email: user.email ?? '',
      siteUrl,
      slug: payment.slug,
    }),
  })
  if (!created.ok || !created.data.id || !created.data.url) return json({ error: 'A Stripe recusou a abertura do pagamento' }, 502)

  const { error: saveError } = await admin.from('payments')
    .update({ stripe_session_id: created.data.id }).eq('id', payment.payment_id)
  if (saveError) return json({ error: 'Não foi possível registrar o pagamento' }, 500)
  return json({ checkout_url: created.data.url, payment_id: payment.payment_id })
})
