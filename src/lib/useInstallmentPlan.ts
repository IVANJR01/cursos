import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Installment = { count: number; amount: number; total: number; free: boolean }

export const brl = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

let request: Promise<{ price_cents?: number; installments?: Installment[] } | null> | null = null

/** Uma consulta por visita: o percurso, o resumo e a tabela usam a mesma resposta. Se falhar, tenta de novo na próxima tela. */
function fetchPlan() {
  if (!supabase) return Promise.resolve(null)
  request ??= supabase.functions.invoke('create-mp-preference?parcelas=1', { method: 'GET' }).then(({ data }) => {
    if (!data?.installments?.length) request = null
    return data ?? null
  })
  return request
}

/** Parcelas que o Mercado Pago informa para esta conta. null = buscando; vazio = sem resposta, sem parcelamento ou com outro preço. */
export function useInstallmentPlan(priceCents: number, enabled = true) {
  const [result, setResult] = useState<{ priceCents: number; plan: Installment[] } | null>(null)

  useEffect(() => {
    if (!enabled || priceCents <= 0) return
    let alive = true
    void fetchPlan().then((data) => {
      if (alive) setResult({ priceCents, plan: data?.price_cents === priceCents && Array.isArray(data.installments) ? data.installments : [] })
    })
    return () => { alive = false }
  }, [priceCents, enabled])

  if (!enabled || priceCents <= 0) return []
  return result?.priceCents === priceCents ? result.plan : null
}

/** A opção com mais parcelas, que é a de menor valor por mês. */
export function longestInstallment(plan: Installment[] | null) {
  const last = plan?.[plan.length - 1]
  return last && last.count > 1 ? last : undefined
}
