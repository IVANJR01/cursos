import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { checkoutDisplayOpen } from '../lib/checkout'
import { hasInstallments, parseCheckoutMethods } from '../lib/paymentMethods'
import { supabase } from '../lib/supabase'

export type PresellCourse = {
  id: string
  slug: string
  title: string
  summary: string
  stage: string
  checkoutAvailable: boolean
  priceCents: number
  methodCount: number
  installments: boolean
}

const fallback: PresellCourse[] = [
  {
    id: 'local-fundamental',
    slug: 'ensino-fundamental',
    title: 'Ensino Fundamental',
    summary: 'Orientação para conclusão do Ensino Fundamental.',
    stage: 'fundamental',
    checkoutAvailable: false,
    priceCents: 0,
    methodCount: 0,
    installments: false,
  },
  {
    id: 'local-medio',
    slug: 'ensino-medio',
    title: 'Ensino Médio',
    summary: 'Orientação para conclusão do Ensino Médio.',
    stage: 'medio',
    checkoutAvailable: false,
    priceCents: 0,
    methodCount: 0,
    installments: false,
  },
]

const PREP_SLUG = 'preparatorio-encceja'

const PresellContext = createContext<{ courses: PresellCourse[]; prep: PresellCourse | null; loading: boolean }>({
  courses: fallback,
  prep: null,
  loading: true,
})

async function courseCheckout(courseId: string, offerSlug: string | undefined) {
  if (!supabase || !offerSlug) return { priceCents: 0, methodCount: 0, installments: false, checkoutAvailable: false }
  const [{ data: status }, { data: methodsPayload }] = await Promise.all([
    supabase.rpc('checkout_status', { p_offer_slug: offerSlug }),
    supabase.rpc('get_checkout_payment_methods', { p_course_id: courseId }),
  ])
  const priceCents = Number(status?.price_cents ?? 0)
  const methods = parseCheckoutMethods(methodsPayload).filter((method) => method.ready !== false)
  const checkoutAvailable = Boolean(status?.checkout_available) && checkoutDisplayOpen(priceCents, methods)
  return { priceCents: checkoutAvailable ? priceCents : 0, methodCount: methods.length, installments: hasInstallments(methods), checkoutAvailable }
}

export function PresellProvider({ children }: { children: ReactNode }) {
  const [courses, setCourses] = useState<PresellCourse[]>(fallback)
  const [prep, setPrep] = useState<PresellCourse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    async function load() {
      const client = supabase
      if (!client) {
        setLoading(false)
        return
      }
      const { data } = await client
        .from('courses')
        .select('id, slug, title, summary, stage')
        .eq('published', true)
        .or(`is_featured_presell.eq.true,slug.eq.${PREP_SLUG}`)
        .order('sort_order')
      if (!alive) return
      const rows = data ?? []
      const next: PresellCourse[] = await Promise.all(rows.map(async (row) => {
        const { data: offer } = await client
          .from('offers')
          .select('slug, price_cents')
          .eq('course_id', row.id)
          .eq('active', true)
          .maybeSingle()
        const checkout = await courseCheckout(row.id, offer?.slug)
        return { ...row, ...checkout }
      }))
      if (alive) {
        // O preparatório não é etapa de ensino: fica fora da lista e só entra no percurso.
        const stages = next.filter((course) => course.slug !== PREP_SLUG)
        setPrep(next.find((course) => course.slug === PREP_SLUG) ?? null)
        setCourses(stages.length ? stages : fallback)
        setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  const value = useMemo(() => ({ courses, prep, loading }), [courses, prep, loading])
  return <PresellContext.Provider value={value}>{children}</PresellContext.Provider>
}

export function usePresell() {
  return useContext(PresellContext)
}
