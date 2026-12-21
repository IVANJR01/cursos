import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { checkoutDisplayOpen, formatOfferPrice } from '../lib/checkout'
import { parseCheckoutMethods } from '../lib/paymentMethods'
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
  const { openLead } = useExpressLead()
  const [course, setCourse] = useState<Course | null>(null)
  const [checkout, setCheckout] = useState<Checkout | null>(null)
  const [methodCount, setMethodCount] = useState(0)
  const [methodsReady, setMethodsReady] = useState(false)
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
          summary: 'Orientação para conclusão do Ensino Fundamental. O catálogo completo aparece assim que os cursos forem publicados.',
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
        setMethodsReady(true)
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
        const { data: methodsPayload } = await supabase.rpc('get_checkout_payment_methods', { p_course_id: data.id })
        setMethodCount(parseCheckoutMethods(methodsPayload).length)
      }
      setMethodsReady(true)
    })()
  }, [slug])

  if (missing) {
    return (
      <PublicShell title="Curso não encontrado">
        <Link to="/cursos" className="font-bold text-electric">Voltar aos cursos</Link>
      </PublicShell>
    )
  }

  if (!course || !methodsReady) return <PublicShell title="Curso"><p>Carregando…</p></PublicShell>

  const price = formatOfferPrice(checkout?.price_cents ?? 0)
  const canPay = Boolean(checkout?.checkout_available && checkoutDisplayOpen(checkout.price_cents ?? 0, Array.from({ length: methodCount })))

  return (
    <PublicShell title={course.title}>
      {course.stage && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-electric">{stageLabel[course.stage] ?? course.stage}</p>}
      <p className="text-navy/70">{course.summary}</p>
      <p className="mt-3 font-bold text-navy">{canPay && price ? price : 'Consulte condições'}</p>
      {canPay ? (
        <Link to={`/matricula/${course.slug}`} className="btn-touch mt-6 inline-flex items-center rounded-2xl bg-sun px-6 font-extrabold text-navy">
          Ir para a matrícula
        </Link>
      ) : (
        <div className="mt-6 rounded-2xl bg-sun/20 p-4 text-sm text-navy">
          O pagamento direto ainda não está disponível para este curso. Deixe seus dados para o atendimento.
          <div className="mt-3">
            <button type="button" className="font-bold text-electric" onClick={() => openLead({ courseSlug: course.slug, source: 'curso-detalhe' })}>Pedir orientação</button>
          </div>
        </div>
      )}
    </PublicShell>
  )
}
