import { serviceClient } from '../_shared/admin.ts'
import { validMpSignature } from '../_shared/mercadopago.ts'

Deno.serve(async (req) => {
  if (req.method === 'GET') return new Response('ok', { status: 200 })
  if (req.method !== 'POST') return new Response('method', { status: 405 })

  const url = new URL(req.url)
  let body: { data?: { id?: string | number }; type?: string; action?: string } = {}
  try {
    body = await req.json()
  } catch {
    body = {}
  }

  const dataId = String(url.searchParams.get('data.id') ?? body.data?.id ?? '')
  const secret = Deno.env.get('MP_WEBHOOK_SECRET') ?? ''
  if (!secret) return new Response('not configured', { status: 503 })
  const ok = await validMpSignature(req.headers.get('x-signature') ?? '', req.headers.get('x-request-id') ?? '', dataId, secret)
  if (!ok) return new Response('invalid signature', { status: 401 })

  const topic = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? body.type ?? ''
  if (topic && topic !== 'payment') return new Response('ignored', { status: 200 })
  if (!dataId) return new Response('missing id', { status: 200 })

  const accessToken = (Deno.env.get('MP_ACCESS_TOKEN') ?? '').trim()
  if (!accessToken) return new Response('not configured', { status: 503 })

  const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!paymentResponse.ok) return new Response('payment lookup failed', { status: 502 })
  const payment = await paymentResponse.json()

  const amountCents = Math.round(Number(payment.transaction_amount ?? 0) * 100)
  const admin = serviceClient()
  const { error } = await admin.rpc('apply_mercadopago_payment', {
    p_mp_payment_id: String(payment.id ?? dataId),
    p_external_reference: String(payment.external_reference ?? ''),
    p_status: String(payment.status ?? ''),
    p_amount_cents: amountCents,
  })
  if (error) return new Response('apply failed', { status: 500 })
  return new Response('ok', { status: 200 })
})
