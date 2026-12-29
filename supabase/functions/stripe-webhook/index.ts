import { serviceClient } from '../_shared/admin.ts'
import { intentId, sessionResult, stripeKeyAllowed, stripeRequest, validStripeSignature, type StripeSession } from '../_shared/stripe.ts'

type StripeCharge = { id: string; refunded?: boolean; amount?: number; currency?: string; payment_intent?: string | null }
type StripeIntent = { id: string; metadata?: Record<string, string> | null }

const SESSION_EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
]

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 })

  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''
  const key = Deno.env.get('STRIPE_SECRET_KEY') ?? ''
  if (!secret || !stripeKeyAllowed(key, Deno.env.get('STRIPE_ALLOW_LIVE') === 'true')) {
    return new Response('not configured', { status: 503 })
  }

  const body = await req.text()
  if (!await validStripeSignature(body, req.headers.get('stripe-signature') ?? '', secret)) {
    return new Response('invalid signature', { status: 400 })
  }
  const event = JSON.parse(body) as { type?: string; data?: { object?: { id?: string } } }
  const type = event.type ?? ''
  const objectId = encodeURIComponent(event.data?.object?.id ?? '')
  if (!objectId) return new Response('ignored', { status: 200 })

  const admin = serviceClient()
  const apply = async (args: Record<string, unknown>) => {
    const { data, error } = await admin.rpc('apply_stripe_payment', args)
    // Erro faz a Stripe avisar de novo mais tarde.
    if (error) return new Response('apply failed', { status: 500 })
    return new Response(data?.applied ? 'ok' : `ignored: ${data?.reason ?? ''}`, { status: 200 })
  }

  if (SESSION_EVENTS.includes(type)) {
    const session = await stripeRequest<StripeSession>(key, `checkout/sessions/${objectId}`)
    if (!session.ok) return new Response('lookup failed', { status: 502 })
    // A conta também vende outros produtos: sem a nossa referência, não é deste site.
    const paymentId = session.data.metadata?.payment_id
    if (!paymentId) return new Response('ignored', { status: 200 })
    return apply({
      p_payment_id: paymentId,
      p_session_id: session.data.id,
      p_payment_intent_id: intentId(session.data),
      p_result: sessionResult(session.data, type),
      p_amount_cents: session.data.amount_total ?? 0,
      p_currency: session.data.currency ?? '',
    })
  }

  if (type === 'charge.refunded') {
    const charge = await stripeRequest<StripeCharge>(key, `charges/${objectId}`)
    if (!charge.ok) return new Response('lookup failed', { status: 502 })
    // Reembolso parcial não muda a situação: a equipe decide.
    if (!charge.data.refunded || !charge.data.payment_intent) return new Response('ignored', { status: 200 })
    const intent = await stripeRequest<StripeIntent>(key, `payment_intents/${encodeURIComponent(charge.data.payment_intent)}`)
    if (!intent.ok) return new Response('lookup failed', { status: 502 })
    const paymentId = intent.data.metadata?.payment_id
    if (!paymentId) return new Response('ignored', { status: 200 })
    return apply({
      p_payment_id: paymentId,
      p_session_id: '',
      p_payment_intent_id: intent.data.id,
      p_result: 'refunded',
      p_amount_cents: charge.data.amount ?? 0,
      p_currency: charge.data.currency ?? '',
    })
  }

  return new Response('ignored', { status: 200 })
})
