export function checkoutUnlocked(available: boolean, priceCents: number) {
  return available && Number.isFinite(priceCents) && priceCents > 0
}
