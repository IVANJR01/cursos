import { ArrowRight, BookOpen, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { enrollmentCta, formatOfferPrice } from '../lib/checkout'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { CourseCardSkeleton } from './Skeleton'
import { WhatsAppIcon } from './ui'

export function Hero() {
  const { settings, loading: settingsLoading } = useSiteSettings()
  const { courses, loading } = usePresell()
  const { openLead } = useExpressLead()
  const copy = settings.presell_copy ?? {}
  const headline = copy.headline || copy.hero_title || 'Conclua o Ensino Fundamental ou o Ensino Médio'
  const subheadline = copy.subheadline || copy.hero_subtitle || 'Escolha a etapa, veja as condições reais e siga a matrícula com conferência da equipe. Sem atalho e sem aprovação automática.'

  const primary = courses.find((course) => course.stage === 'medio' && course.checkoutAvailable)
    ?? courses.find((course) => course.checkoutAvailable)

  return (
    <section id="topo" className="relative overflow-hidden bg-navy pb-16 pt-28 sm:pb-20 sm:pt-32">
      <div className="absolute inset-0 bg-gradient-to-b from-electric/20 via-navy to-navy" aria-hidden />
      <div className="absolute -top-24 left-1/2 h-72 w-[720px] -translate-x-1/2 rounded-full bg-electric/25 blur-[90px]" aria-hidden />

      <div className="container-x relative">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-sun">Ensino Fundamental e Ensino Médio</p>
        {settingsLoading ? (
          <div className="mt-4 space-y-3" aria-busy="true">
            <div className="skeleton h-12 w-4/5 bg-white/10" />
            <div className="skeleton h-6 w-3/5 bg-white/10" />
          </div>
        ) : (
          <>
            <h1 className="mt-4 max-w-3xl font-extrabold text-white">{headline}</h1>
            <p className="mt-4 max-w-2xl text-base text-white/85 sm:text-lg">{subheadline}</p>
          </>
        )}

        <div id="etapas" className="mt-8 grid gap-4 lg:grid-cols-2">
          {loading ? (
            <>
              <CourseCardSkeleton />
              <CourseCardSkeleton />
            </>
          ) : courses.map((course) => {
            const medio = course.stage === 'medio'
            const Icon = medio ? GraduationCap : BookOpen
            const price = formatOfferPrice(course.priceCents)
            const cta = enrollmentCta(course.priceCents, course.methodCount)
            const body = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-electric text-white">
                    <Icon className="h-6 w-6" />
                  </span>
                  {medio && (
                    <span className="rounded-full bg-sun px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-navy">Mais procurado</span>
                  )}
                </div>
                <h2 className="mt-4 text-2xl font-extrabold text-navy">{course.title}</h2>
                <p className="mt-2 text-sm text-navy/70">{course.summary}</p>
                <p className="mt-4 text-sm font-bold text-navy">
                  {price && cta === 'checkout' ? price : <span className="rounded-full bg-mist px-3 py-1 text-navy">Consulte condições</span>}
                </p>
                <span className="btn-touch mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sun px-4 font-extrabold text-navy">
                  {cta === 'checkout' ? 'Ir para a matrícula' : 'Pedir atendimento'}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </>
            )
            if (cta === 'checkout') {
              return (
                <Link key={course.slug} to={`/matricula/${course.slug}`} className="block cursor-pointer rounded-2xl bg-white p-5 shadow-card transition hover:-translate-y-0.5">
                  {body}
                </Link>
              )
            }
            return (
              <button
                key={course.slug}
                type="button"
                onClick={() => openLead({ stage: medio ? 'Ensino Médio' : 'Ensino Fundamental', courseSlug: course.slug, source: `card-${course.slug}` })}
                className="block w-full cursor-pointer rounded-2xl bg-white p-5 text-left shadow-card transition hover:-translate-y-0.5"
              >
                {body}
              </button>
            )
          })}
        </div>

        <div id="hero-cta" className="mt-6 flex flex-col gap-3 sm:flex-row">
          {primary ? (
            <Link to={`/matricula/${primary.slug}`} className="btn-touch inline-flex items-center justify-center gap-2 rounded-2xl bg-sun px-6 font-extrabold text-navy shadow-glow">
              Quero me matricular <ArrowRight className="h-5 w-5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openLead({ source: 'hero-principal' })}
              className="btn-touch inline-flex items-center justify-center gap-2 rounded-2xl bg-sun px-6 font-extrabold text-navy shadow-glow"
            >
              Quero me matricular <ArrowRight className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openLead({ source: 'hero-whatsapp' })}
            className="btn-touch inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 px-6 font-bold text-white"
          >
            <WhatsAppIcon className="h-5 w-5" /> Tirar dúvida no WhatsApp
          </button>
        </div>
      </div>
    </section>
  )
}
