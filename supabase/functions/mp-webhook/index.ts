import { serviceClient } from '../_shared/admin.ts'

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function validSignature(req: Request, dataId: string, secret: string) {
  const signature = req.headers.get('x-signature') ?? ''
  const requestId = req.headers.get('x-request-id') ?? ''
  const parts = Object.fromEntries(signature.split(',').map((part) => {
    const [key, ...rest] = part.split('=')
    return [key.trim(), rest.join('=').trim()]
  }))
  const ts = parts.ts ?? ''
  const v1 = parts.v1 ?? ''
  if (!ts || !v1) return false

  const manifest = [
    dataId ? `id:${dataId.toLowerCase()};` : '',
    requestId ? `request-id:${requestId};` : '',
    `ts:${ts};`,
  ].join('')

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest)))
  if (digest.length !== v1.length) return false
  let diff = 0
  for (let i = 0; i < digest.length; i += 1) diff |= digest.charCodeAt(i) ^ v1.charCodeAt(i)
  return diff === 0
}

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
  const ok = await validSignature(req, dataId, secret)
  if (!ok) return new Response('invalid signature', { status: 401 })

  const topic = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? body.type ?? ''
  if (topic && topic !== 'payment') return new Response('ignored', { status: 200 })
  if (!dataId) return new Response('missing id', { status: 200 })

  const accessToken = Deno.env.get('MP_ACCESS_TOKEN') ?? ''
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
