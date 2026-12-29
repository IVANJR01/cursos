import { formatOfferPrice } from '../lib/checkout'
import { brl, longestInstallment, useInstallmentPlan } from '../lib/useInstallmentPlan'

/** Parcela em destaque, com o preço à vista sempre junto. Sem as parcelas, mostra só o preço à vista.
 *  compact tira o total parcelado: só use onde a tela seguinte, antes de pagar, mostra esse total. */
export function OfferPrice({ priceCents, installments, dark = false, large = true, compact = false }: { priceCents: number; installments: boolean; dark?: boolean; large?: boolean; compact?: boolean }) {
  const plan = useInstallmentPlan(priceCents, installments)
  const best = longestInstallment(plan)
  const price = formatOfferPrice(priceCents)
  if (!price) return null

  const main = `font-extrabold ${large ? 'text-3xl' : 'text-2xl'} ${dark ? 'text-sun' : 'text-navy'}`
  const strong = dark ? 'text-white' : 'text-navy'
  const soft = dark ? 'text-white/80' : 'text-navy/70'
  if (plan === null) return <div role="status" aria-label="Buscando o valor" className={`h-20 animate-pulse rounded-2xl ${dark ? 'bg-white/10' : 'bg-mist'}`} />
  if (!best) return <p className={main}>{price} <span className={`text-base font-bold ${soft}`}>à vista</span></p>
  return (
    <div>
      <p className={main}><span className="text-xl">{best.count}x de</span> <span className="whitespace-nowrap">{brl(best.amount)}</span></p>
      <p className={`text-base font-bold ${strong}`}>{compact && !best.free ? 'com juros, ou' : 'ou'} {price} à vista</p>
      {!compact && <p className={`text-sm ${soft}`}>Total parcelado: {brl(best.total)}{best.free ? ', sem juros' : ', com juros'} <span className="whitespace-nowrap">(cartão Visa)</span></p>}
    </div>
  )
}
