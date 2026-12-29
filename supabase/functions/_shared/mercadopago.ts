/** Regras do Mercado Pago sem dependências, para poderem ser testadas fora do servidor. */

export const MAX_INSTALLMENTS = 12

export function preferenceParams(input: {
  paymentId: string
  amountCents: number
  title: string
  email: string
  siteUrl: string
  supabaseUrl: string
  slug: string
  /** Curso preparatório: o Pix e o cartão à vista já são da Stripe, então aqui fica só o cartão de crédito. */
  creditOnly: boolean
}): Record<string, unknown> {
  const back = `${input.siteUrl}/matricula/${input.slug}`
  return {
    items: [{ title: input.title, quantity: 1, unit_price: input.amountCents / 100, currency_id: 'BRL' }],
    ...(input.email ? { payer: { email: input.email } } : {}),
    external_reference: input.paymentId,
    // O parâmetro pede o aviso no formato novo, que vem assinado.
    notification_url: `${input.supabaseUrl}/functions/v1/mp-webhook?source_news=webhooks`,
    back_urls: {
      success: `${back}?retorno=sucesso`,
      failure: `${back}?retorno=falha`,
      pending: `${back}?retorno=pendente`,
    },
    auto_return: 'approved',
    ...(input.creditOnly ? {
      payment_methods: {
        excluded_payment_types: ['ticket', 'atm', 'bank_transfer', 'debit_card', 'prepaid_card'].map((id) => ({ id })),
        installments: MAX_INSTALLMENTS,
      },
    } : {}),
  }
}

/** A Public Key e o Access Token começam igual (APP_USR-) e a consulta de parcelas aceita as duas. Só o token cobra. */
export function keyKind(key: string): 'vazia' | 'public_key' | 'access_token' | 'desconhecida' {
  const value = key.trim()
  if (!value) return 'vazia'
  if (/^(APP_USR|TEST)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) return 'public_key'
  if (/^(APP_USR|TEST)-\d+-\d+-[0-9a-f]+-\d+$/i.test(value)) return 'access_token'
  return 'desconhecida'
}

type PayerCost = { installments?: number; installment_rate?: number; installment_amount?: number; total_amount?: number }

/** Até quantas parcelas a conta oferece sem juros para o aluno, segundo o próprio Mercado Pago. */
export function interestFree(data: unknown): number {
  const costs = Array.isArray(data) ? (data[0] as { payer_costs?: PayerCost[] } | undefined)?.payer_costs : undefined
  if (!Array.isArray(costs)) return 0
  return Math.max(0, ...costs.filter((cost) => cost.installment_rate === 0).map((cost) => cost.installments ?? 0))
}

export type Installment = { count: number; amount: number; total: number; free: boolean }

/** Tabela de parcelas que a conta oferece, para o aluno ver o valor antes de sair do site. */
export function installmentPlan(data: unknown): Installment[] {
  const costs = Array.isArray(data) ? (data[0] as { payer_costs?: PayerCost[] } | undefined)?.payer_costs : undefined
  if (!Array.isArray(costs)) return []
  return costs
    .map((cost) => ({
      count: Number(cost.installments),
      amount: Number(cost.installment_amount),
      total: Number(cost.total_amount),
      free: cost.installment_rate === 0,
    }))
    .filter((item) => Number.isInteger(item.count) && item.count >= 1 && item.count <= MAX_INSTALLMENTS && item.amount > 0 && item.total > 0)
    .sort((a, b) => a.count - b.count)
}

function hex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function validMpSignature(signature: string, requestId: string, dataId: string, secret: string): Promise<boolean> {
  if (!secret) return false
  const parts = Object.fromEntries(signature.split(',').map((part) => {
    const [key, ...rest] = part.split('=')
    return [key.trim(), rest.join('=').trim()]
  }))
  const ts = parts.ts ?? ''
  const v1 = parts.v1 ?? ''
  if (!ts || !v1) return false
  const manifest = `${dataId ? `id:${dataId.toLowerCase()};` : ''}${requestId ? `request-id:${requestId};` : ''}ts:${ts};`
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(manifest)))
  if (digest.length !== v1.length) return false
  let diff = 0
  for (let i = 0; i < digest.length; i += 1) diff |= digest.charCodeAt(i) ^ v1.charCodeAt(i)
  return diff === 0
}
