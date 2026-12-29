const paymentStatus: Record<string, string> = {
  pendente: 'Em conferência',
  confirmado: 'Pagamento confirmado',
  recusado: 'Pagamento recusado',
  estornado: 'Pagamento estornado',
}

const paymentProvider: Record<string, string> = {
  pix_manual: 'Pix',
  external_link: 'Link de pagamento',
  mercadopago: 'Mercado Pago',
  stripe: 'Cartão ou Pix (Stripe)',
}

export function paymentStatusLabel(status: string, hasProof = true) {
  if (status === 'pendente' && !hasProof) return 'Aguardando pagamento'
  return paymentStatus[status] ?? 'Em conferência'
}

export function paymentProviderLabel(provider: string) {
  return paymentProvider[provider] ?? 'Pagamento'
}

/** O painel grava texto livre. Só o valor padrão do banco precisa de tradução. */
export function certificateStatusLabel(status: string) {
  return !status || status === 'not_started' ? 'Ainda não iniciado' : status
}
