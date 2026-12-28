import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type TestimonialItem = { nome: string; etapa: string; texto: string }

/** Só depoimentos reais, autorizados e publicados no Painel. */
export function useTestimonials(): TestimonialItem[] {
  const [items, setItems] = useState<TestimonialItem[]>([])
  useEffect(() => {
    if (!supabase) return
    let alive = true
    void supabase
      .from('testimonials')
      .select('author_name, stage_label, body')
      .eq('is_published', true)
      .eq('consent_granted', true)
      .then(({ data, error }) => {
        if (alive && !error) setItems((data ?? []).map((row) => ({ nome: row.author_name, etapa: row.stage_label, texto: row.body })))
      })
    return () => { alive = false }
  }, [])
  return items
}
