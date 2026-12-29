import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Installment = { count: number; amount: number; total: number; free: boolean }

const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Parcelas que o Mercado Pago informa para esta conta. Sem resposta, ou com outro preço, volta ao aviso simples. */
export function InstallmentTable({ priceCents, interestFree }: { priceCents: number; interestFree: number }) {
  const [plan, setPlan] = useState<Installment[] | null>(null)

  useEffect(() => {
    if (!supabase) return
    let alive = true
    void supabase.functions.invoke('create-mp-preference?parcelas=1', { method: 'GET' }).then(({ data }) => {
      if (!alive) return
      setPlan(data?.price_cents === priceCents && Array.isArray(data?.installments) ? data.installments : [])
    })
    return () => { alive = false }
  }, [priceCents])

  if (plan === null) return <div role="status" aria-label="Buscando as parcelas" className="mt-3 h-64 animate-pulse rounded-2xl bg-mist" />
  if (plan.length === 0) {
    return <p className="mt-1 text-sm text-navy/70">{interestFree > 1 ? `Até ${interestFree}x sem juros. Acima disso, com juros.` : 'Parcelas com juros. Você vê o valor de cada uma antes de confirmar.'}</p>
  }
  return (
    <>
      <ul className="mt-3 grid grid-flow-col grid-cols-2 gap-x-5 border-t border-navy/10" style={{ gridTemplateRows: `repeat(${Math.ceil(plan.length / 2)}, auto)` }}>
        {plan.map((item) => (
          <li key={item.count} className="border-b border-navy/10 py-2">
            <span className="block whitespace-nowrap text-sm font-bold text-navy sm:text-base">{item.count}x {brl(item.amount)}</span>
            <span className={`block text-xs ${item.free ? 'font-bold text-emerald-700' : 'text-navy/70'}`}>{item.free ? 'sem juros' : `total ${brl(item.total)}`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-navy/70">Valores do Mercado Pago para cartão de crédito Visa. Outros cartões podem mudar um pouco: você confere antes de confirmar.</p>
    </>
  )
}
