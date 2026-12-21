export function checkoutUnlocked(available: boolean, priceCents: number) {
  return available && Number.isFinite(priceCents) && priceCents > 0
}

/** Checkout visível só com preço positivo e pelo menos uma forma ativa e pronta. */
export function checkoutDisplayOpen(priceCents: number, methods: readonly unknown[]) {
  return checkoutUnlocked(true, priceCents) && methods.length > 0
}
