import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'

export type PresellCourse = {
  id: string
  slug: string
  title: string
  summary: string
  stage: string
  checkoutAvailable: boolean
}

const fallback: PresellCourse[] = [
  {
    id: 'local-fundamental',
    slug: 'ensino-fundamental',
    title: 'Ensino Fundamental',
    summary: 'Orientação para conclusão do Ensino Fundamental.',
    stage: 'fundamental',
    checkoutAvailable: false,
  },
  {
    id: 'local-medio',
    slug: 'ensino-medio',
    title: 'Ensino Médio',
    summary: 'Orientação para conclusão do Ensino Médio.',
    stage: 'medio',
    checkoutAvailable: false,
  },
]

const PresellContext = createContext<{ courses: PresellCourse[]; loading: boolean }>({
  courses: fallback,
  loading: true,
})

export function PresellProvider({ children }: { children: ReactNode }) {
  const [courses, setCourses] = useState<PresellCourse[]>(fallback)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase) {
        setLoading(false)
        return
      }
      const { data } = await supabase
        .from('courses')
        .select('id, slug, title, summary, stage')
        .eq('published', true)
        .eq('is_featured_presell', true)
        .order('sort_order')
      if (!alive) return
      const rows = data ?? []
      const next: PresellCourse[] = []
      for (const row of rows) {
        const { data: offer } = await supabase
          .from('offers')
          .select('slug, price_cents')
          .eq('course_id', row.id)
          .eq('active', true)
          .maybeSingle()
        let checkoutAvailable = false
        if (offer?.slug) {
          const { data: status } = await supabase.rpc('checkout_status', { p_offer_slug: offer.slug })
          checkoutAvailable = Boolean(status?.checkout_available) && Number(status?.price_cents ?? 0) > 0
        }
        next.push({ ...row, checkoutAvailable })
      }
      if (alive) {
        setCourses(next.length ? next : fallback)
        setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  const value = useMemo(() => ({ courses, loading }), [courses, loading])
  return <PresellContext.Provider value={value}>{children}</PresellContext.Provider>
}

export function usePresell() {
  return useContext(PresellContext)
}
