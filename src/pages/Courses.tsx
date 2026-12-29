import { useEffect, useState } from 'react'
import { BookOpen, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { OfferPrice } from '../components/OfferPrice'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { checkoutDisplayOpen } from '../lib/checkout'
import { hasInstallments, parseCheckoutMethods } from '../lib/paymentMethods'
import { supabase } from '../lib/supabase'
import { PublicShell } from './PublicShell'

type Course = { id: string; slug: string; title: string; summary: string; stage: string; checkoutAvailable: boolean; priceCents: number; installments: boolean }

const stageLabel: Record<string, string> = {
  fundamental: 'Ensino Fundamental',
  medio: 'Ensino Médio',
}

export function Courses() {
  const { openLead } = useExpressLead()
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setCourses([
        { id: 'local-fundamental', slug: 'ensino-fundamental', title: 'Ensino Fundamental', summary: 'Orientação para conclusão do Ensino Fundamental.', stage: 'fundamental', checkoutAvailable: false, priceCents: 0, installments: false },
        { id: 'local-medio', slug: 'ensino-medio', title: 'Ensino Médio', summary: 'Orientação para conclusão do Ensino Médio.', stage: 'medio', checkoutAvailable: false, priceCents: 0, installments: false },
      ])
      setError('Fale com a equipe para conhecer os requisitos e as condições de cada curso.')
      setLoading(false)
      return
    }
    const client = supabase
    void (async () => {
      const { data, error: err } = await client.from('courses').select('id, slug, title, summary, stage').eq('published', true).order('sort_order')
      if (err) {
        setError('Não foi possível carregar os cursos.')
        setLoading(false)
        return
      }
      const next: Course[] = []
      for (const row of data ?? []) {
        const { data: offer } = await client.from('offers').select('slug').eq('course_id', row.id).eq('active', true).maybeSingle()
        let checkoutAvailable = false
        let priceCents = 0
        let installments = false
        if (offer?.slug) {
          const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
          const price = Number(status?.price_cents ?? 0)
          const { data: methodsPayload } = await client.rpc('get_checkout_payment_methods', { p_course_id: row.id })
          const methods = parseCheckoutMethods(methodsPayload)
          checkoutAvailable = Boolean(status?.checkout_available) && checkoutDisplayOpen(price, methods)
          priceCents = checkoutAvailable ? price : 0
          installments = hasInstallments(methods)
        }
        next.push({ ...row, checkoutAvailable, priceCents, installments })
      }
      setCourses(next)
      setLoading(false)
    })()
  }, [])

  return (
    <PublicShell title="Cursos">
      {error && <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-navy/75 shadow-card">{error}</p>}
      {loading && <p className="rounded-3xl bg-white p-6 shadow-card text-navy/70">Carregando cursos…</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {courses.map((course) => {
          return (
          <li key={course.slug} className="flex flex-col rounded-3xl bg-white p-6 shadow-card sm:p-8">
            <span className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-electric to-electric-600 text-white shadow-blue">
              {course.stage === 'medio' ? <GraduationCap className="h-7 w-7" /> : <BookOpen className="h-7 w-7" />}
            </span>
            <p className="text-xs font-bold uppercase tracking-wider text-electric">{stageLabel[course.stage] ?? course.stage}</p>
            <h2 className="mt-1 text-xl font-extrabold text-navy">{course.title}</h2>
            <p className="mt-2 text-sm text-navy/70">{course.summary}</p>
            <div className="mb-6 mt-3 text-sm font-bold text-navy">{course.priceCents > 0 ? <OfferPrice priceCents={course.priceCents} installments={course.installments} large={false} /> : 'Consulte condições'}</div>
            <div className="mt-auto grid gap-3">
              <Link to={`/cursos/${course.slug}`} className="btn-touch flex items-center justify-center rounded-2xl border-2 border-navy/15 font-bold text-navy transition hover:border-electric hover:text-electric">Ver detalhes</Link>
              {course.checkoutAvailable ? (
                <Link to={`/matricula/${course.slug}`} className="btn-primary">Ir para a matrícula</Link>
              ) : (
                <button type="button" className="btn-primary" onClick={() => openLead({ courseSlug: course.slug, source: 'cursos' })}>Pedir orientação</button>
              )}
            </div>
          </li>
          )
        })}
      </ul>
    </PublicShell>
  )
}
