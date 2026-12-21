export function checkoutUnlocked(available: boolean, priceCents: number) {
  return available && Number.isFinite(priceCents) && priceCents > 0
}

/** Checkout visível só com preço positivo e pelo menos uma forma ativa e pronta. */
export function checkoutDisplayOpen(priceCents: number, methods: readonly unknown[]) {
  return checkoutUnlocked(true, priceCents) && methods.length > 0
}

/** Nunca formata R$ 0,00. Preço só aparece quando é positivo. */
export function formatOfferPrice(priceCents: number): string | null {
  if (!Number.isFinite(priceCents) || priceCents <= 0) return null
  return (priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function enrollmentCta(priceCents: number, methodCount: number): 'checkout' | 'lead' {
  return checkoutDisplayOpen(priceCents, Array.from({ length: Math.max(0, methodCount) })) ? 'checkout' : 'lead'
}
