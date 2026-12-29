/** Regras da Stripe sem dependências, para poderem ser testadas fora do servidor. */

export type StripeSession = {
  id: string
  ui_mode?: string | null
  client_secret?: string | null
  url?: string | null
  status?: string | null
  payment_status?: string | null
  amount_total?: number | null
  currency?: string | null
  payment_intent?: string | { id: string } | null
  metadata?: Record<string, string> | null
}

/** Versão da API usada para abrir o pagamento. O nome `elements` do formulário no site depende dela. */
export const CHECKOUT_API_VERSION = '2026-12-16.endive'

export type StripeResult = 'paid' | 'pending' | 'failed'

/** Chave de produção só é aceita quando a liberação é ligada de propósito. */
export function stripeKeyAllowed(key: string, allowLive: boolean): boolean {
  if (/^(sk|rk)_test_/.test(key)) return true
  return allowLive && /^(sk|rk)_live_/.test(key)
}

/**
 * A chave pública vai para o navegador. Só serve se for do mesmo ambiente e da mesma conta da chave secreta:
 * as duas carregam o número da conta logo depois do prefixo. Se não servir, o aluno paga na página da Stripe.
 */
export function matchingPublicKey(publicKey: string, secretKey: string): string {
  const pub = /^pk_(test|live)_(\w{16})\w+$/.exec(publicKey.trim())
  const secret = /^(?:sk|rk)_(test|live)_(\w{16})\w+$/.exec(secretKey.trim())
  return pub && secret && pub[1] === secret[1] && pub[2] === secret[2] ? publicKey.trim() : ''
}

/** A Stripe recebe formulário com chaves entre colchetes: a[b][0][c]=valor. */
export function toForm(value: Record<string, unknown>, prefix = '', form = new URLSearchParams()): URLSearchParams {
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined || item === null) continue
    const name = prefix ? `${prefix}[${key}]` : key
    if (typeof item === 'object') toForm(item as Record<string, unknown>, name, form)
    else form.append(name, String(item))
  }
  return form
}

export function checkoutParams(input: {
  paymentId: string
  enrollmentId: string
  amountCents: number
  title: string
  email: string
  siteUrl: string
  slug: string
  onSite?: boolean
}): Record<string, unknown> {
  const metadata = { payment_id: input.paymentId, enrollment_id: input.enrollmentId }
  const back = `${input.siteUrl}/matricula/${input.slug}`
  return {
    mode: 'payment',
    client_reference_id: input.paymentId,
    customer_email: input.email || undefined,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'brl',
        unit_amount: input.amountCents,
        product_data: { name: input.title },
      },
    }],
    metadata,
    payment_intent_data: { metadata },
    ...(input.onSite
      ? { ui_mode: 'elements', return_url: `${back}?retorno=sucesso` }
      : { locale: 'pt-BR', success_url: `${back}?retorno=sucesso`, cancel_url: `${back}?retorno=cancelado` }),
  }
}

export function intentId(session: StripeSession): string {
  const intent = session.payment_intent
  return typeof intent === 'string' ? intent : intent?.id ?? ''
}

/** O resultado vem da sessão consultada na hora. O evento só diz quando um Pix ou boleto falhou de vez. */
export function sessionResult(session: StripeSession, eventType = ''): StripeResult {
  if (session.payment_status === 'paid') return 'paid'
  if (session.status === 'expired' || eventType === 'checkout.session.async_payment_failed') return 'failed'
  return 'pending'
}

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Confere o cabeçalho Stripe-Signature sobre o corpo original e recusa avisos com mais de 5 minutos. */
export async function validStripeSignature(
  body: string, header: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000), tolerance = 300,
): Promise<boolean> {
  if (!secret) return false
  const pairs = header.split(',').map((part) => part.trim().split('='))
  const timestamp = pairs.find(([key]) => key === 't')?.[1] ?? ''
  const signatures = pairs.filter(([key]) => key === 'v1').map(([, value]) => value ?? '')
  if (!/^\d+$/.test(timestamp) || signatures.length === 0) return false
  if (Math.abs(nowSeconds - Number(timestamp)) > tolerance) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${body}`)))
  return signatures.some((signature) => sameText(signature, digest))
}

export async function stripeRequest<T>(
  key: string, path: string, options: { form?: Record<string, unknown>; idempotencyKey?: string; version?: string } = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` }
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey
  if (options.version) headers['Stripe-Version'] = options.version
  if (options.form) headers['Content-Type'] = 'application/x-www-form-urlencoded'
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: options.form ? 'POST' : 'GET',
    headers,
    body: options.form ? toForm(options.form).toString() : undefined,
  })
  return { ok: response.ok, status: response.status, data: await response.json().catch(() => ({})) as T }
}
