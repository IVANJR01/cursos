import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PublicShell } from './PublicShell'

type Course = { id: string; slug: string; title: string; summary: string; stage?: string }

const stageLabel: Record<string, string> = {
  fundamental: 'Ensino Fundamental',
  medio: 'Ensino Médio',
}
type Checkout = { checkout_available: boolean; price_cents: number }

export function CourseDetail() {
  const { slug = '' } = useParams()
  const [course, setCourse] = useState<Course | null>(null)
  const [checkout, setCheckout] = useState<Checkout | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    if (!slug) {
      setMissing(true)
      return
    }
    if (!supabase) {
      const fallback: Record<string, Course> = {
        'ensino-fundamental': {
          id: 'local-fundamental',
          slug: 'ensino-fundamental',
          title: 'Ensino Fundamental',
          summary: 'Orientação para conclusão do Ensino Fundamental. O catálogo completo aparece quando o Supabase do novo projeto estiver configurado.',
          stage: 'fundamental',
        },
        'ensino-medio': {
          id: 'local-medio',
          slug: 'ensino-medio',
          title: 'Ensino Médio',
          stage: 'medio',
          summary: 'Orientação para conclusão do Ensino Médio. O pagamento direto só aparece com preço e meio de pagamento configurados.',
        },
      }
      const local = fallback[slug]
      if (!local) setMissing(true)
      else {
        setCourse(local)
        setCheckout({ checkout_available: false, price_cents: 0 })
      }
      return
    }
    void (async () => {
      const { data } = await supabase.from('courses').select('id, slug, title, summary, stage').eq('slug', slug).eq('published', true).maybeSingle()
      if (!data) {
        setMissing(true)
        return
      }
      setCourse(data as Course)
      const { data: offer } = await supabase.from('offers').select('slug').eq('course_id', data.id).eq('active', true).maybeSingle()
      if (offer?.slug) {
        const { data: status } = await supabase.rpc('checkout_status', { p_offer_slug: offer.slug })
        setCheckout(status as Checkout)
      }
    })()
  }, [slug])

  if (missing) {
    return (
      <PublicShell title="Curso não encontrado">
        <Link to="/cursos" className="font-bold text-electric">Voltar aos cursos</Link>
      </PublicShell>
    )
  }

  if (!course) return <PublicShell title="Curso"><p>Carregando…</p></PublicShell>

  const canPay = Boolean(checkout?.checkout_available && (checkout.price_cents ?? 0) > 0)

  return (
    <PublicShell title={course.title}>
      {course.stage && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-electric">{stageLabel[course.stage] ?? course.stage}</p>}
      <p className="text-navy/70">{course.summary}</p>
      {canPay ? (
        <Link to={`/matricula/${course.slug}`} className="mt-6 inline-flex rounded-2xl bg-navy px-6 py-3 font-bold text-white">
          Pré-matrícula
        </Link>
      ) : (
        <div className="mt-6 rounded-2xl bg-sun/20 p-4 text-sm text-navy">
          O pagamento direto ainda não está disponível para este curso. Fale com a equipe pelo formulário de contato para receber orientação.
          <div className="mt-3">
            <Link to="/#contato" className="font-bold text-electric">Pedir orientação</Link>
          </div>
        </div>
      )}
    </PublicShell>
  )
}
