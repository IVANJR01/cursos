import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { OfferPrice } from '../components/OfferPrice'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { checkoutDisplayOpen } from '../lib/checkout'
import { hasInstallments, parseCheckoutMethods } from '../lib/paymentMethods'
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
  const [installments, setInstallments] = useState(false)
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
          summary: 'Orientação para conclusão do Ensino Fundamental. Fale com a equipe para conhecer os requisitos e as condições.',
          stage: 'fundamental',
        },
        'ensino-medio': {
          id: 'local-medio',
          slug: 'ensino-medio',
          title: 'Ensino Médio',
          stage: 'medio',
          summary: 'Orientação para conclusão do Ensino Médio. Fale com a equipe para conhecer os requisitos e as condições.',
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
        const methods = parseCheckoutMethods(methodsPayload)
        setMethodCount(methods.length)
        setInstallments(hasInstallments(methods))
      }
      setMethodsReady(true)
    })()
  }, [slug])

  if (missing) {
    return (
      <PublicShell title="Curso não encontrado">
        <Link to="/cursos" className="btn-primary">Voltar aos cursos</Link>
      </PublicShell>
    )
  }

  if (!course || !methodsReady) return <PublicShell title="Curso"><p className="rounded-3xl bg-white p-6 shadow-card">Carregando…</p></PublicShell>

  const canPay = Boolean(checkout?.checkout_available && checkoutDisplayOpen(checkout.price_cents ?? 0, Array.from({ length: methodCount })))

  return (
    <PublicShell title={course.title}>
      <div className="rounded-3xl bg-white p-6 shadow-card sm:p-8">
      {course.stage && <p className="mb-2 text-xs font-bold uppercase tracking-wider text-electric">{stageLabel[course.stage] ?? course.stage}</p>}
      <p className="text-navy/70">{course.summary}</p>
      <div className="mt-3 font-bold text-navy">{canPay && checkout ? <OfferPrice priceCents={checkout.price_cents} installments={installments} /> : 'Consulte condições'}</div>
      {canPay ? (
        <Link to={`/matricula/${course.slug}`} className="btn-primary mt-6">
          Ir para a matrícula
        </Link>
      ) : (
        <div className="mt-6 rounded-2xl bg-mist p-5 text-[15px] text-navy/80">
          A matrícula deste curso começa pelo atendimento. Deixe seus dados e a equipe explica os próximos passos.
          <div className="mt-3">
            <button type="button" className="btn-primary" onClick={() => openLead({ courseSlug: course.slug, source: 'curso-detalhe' })}>Pedir orientação</button>
          </div>
        </div>
      )}
      </div>
    </PublicShell>
  )
}
