import { publicConfigHasSecretKeys, safeCheckoutUrl } from './safeContent'

export const PAYMENT_METHOD_TYPES = ['pix_manual', 'external_link', 'mercadopago_api', 'whatsapp_manual', 'stripe_checkout'] as const
export type PaymentMethodType = (typeof PAYMENT_METHOD_TYPES)[number]

export const EXTERNAL_PROVIDERS = [
  'Mercado Pago Link',
  'PagBank',
  'InfinitePay',
  'Asaas',
  'Stripe Payment Link',
  'Kiwify',
  'Hotmart',
  'Cakto',
  'Outro',
] as const

export type CheckoutPaymentMethod = {
  id: string | null
  name: string
  method_type: PaymentMethodType
  provider_name: string | null
  description: string | null
  instructions: string | null
  button_label: string | null
  public_config: Record<string, unknown>
  supports_installments: boolean
  max_installments: number | null
  course_id: string | null
  is_active?: boolean
  sort_order: number
  ready: boolean
  status_badge: 'ativa' | 'pausada' | 'requer_configuracao'
  fallback?: boolean
}

export function parseCheckoutMethods(payload: unknown): CheckoutPaymentMethod[] {
  if (!payload || typeof payload !== 'object') return []
  const methods = (payload as { methods?: unknown }).methods
  if (!Array.isArray(methods)) return []
  return methods.filter((item): item is CheckoutPaymentMethod => {
    if (!item || typeof item !== 'object') return false
    const row = item as CheckoutPaymentMethod
    return PAYMENT_METHOD_TYPES.includes(row.method_type)
  })
}

/** Preço do Pix quando ele é menor que o do cartão. Zero quando o valor é um só. */
export function pixPriceCents(methods: CheckoutPaymentMethod[], cardCents: number): number {
  const cents = Number(methods.find((method) => method.method_type === 'stripe_checkout')?.public_config?.pix_price_cents ?? 0)
  return Number.isInteger(cents) && cents > 0 && cents < cardCents ? cents : 0
}

export function validatePaymentMethodDraft(input: {
  name: string
  method_type: PaymentMethodType
  public_config: Record<string, unknown>
  is_active: boolean
  mercadopagoReady: boolean
  whatsappNumber: string
}): string | null {
  if (input.name.trim().length < 2) return 'Informe o nome da forma de pagamento.'
  if (publicConfigHasSecretKeys(input.public_config)) {
    return 'Não grave access_token, api_key, secret_key, webhook_secret, client_secret nem service_role no banco.'
  }
  if (input.method_type === 'external_link') {
    const url = String(input.public_config.checkout_url ?? '')
    if (!safeCheckoutUrl(url)) return 'O link de pagamento precisa começar com https://.'
  }
  if (input.method_type === 'pix_manual') {
    if (!String(input.public_config.pix_key ?? '').trim() || !String(input.public_config.pix_recipient_name ?? '').trim()) {
      return 'Pix manual precisa da chave e do nome do recebedor.'
    }
  }
  if (input.method_type === 'whatsapp_manual' && !input.whatsappNumber.trim()) {
    return 'Cadastre o WhatsApp em Configurações antes de usar este meio.'
  }
  if (input.method_type === 'mercadopago_api') {
    const environment = String(input.public_config.environment ?? '')
    if (environment !== 'test' && environment !== 'production') return 'Informe o ambiente test ou production.'
    if (input.is_active && !input.mercadopagoReady) {
      return 'Mercado Pago API só pode ficar ativa quando o servidor estiver pronto.'
    }
  }
  return null
}

export function statusBadgeLabel(badge: CheckoutPaymentMethod['status_badge']) {
  if (badge === 'ativa') return 'Ativa'
  if (badge === 'requer_configuracao') return 'Falta configurar'
  return 'Pausada'
}

export function methodTypeLabel(type: PaymentMethodType) {
  if (type === 'pix_manual') return 'Pix'
  if (type === 'external_link') return 'Link de pagamento'
  if (type === 'mercadopago_api') return 'Mercado Pago automático'
  if (type === 'stripe_checkout') return 'Stripe automática'
  return 'WhatsApp'
}
