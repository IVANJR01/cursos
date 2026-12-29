import { lazy, Suspense } from 'react'
import { ArrowRight, BookOpen, GraduationCap, MessageCircle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { PhoneChat } from './PhoneChat'
import { WhatsAppIcon, ctaClass } from './ui'

// O áudio de teste foi feito no plano grátis do ElevenLabs, que não permite uso comercial.
// Por isso só entra na versão de teste. Ver docs/narracao.md antes de liberar no site.
const Narration = __VERCEL_PREVIEW__ ? lazy(() => import('./Narration')) : null

const tiles = [
  { to: '/cursos/ensino-fundamental', icon: BookOpen, t: 'Ensino Fundamental', d: 'Uma nova oportunidade para continuar sua jornada.' },
  { to: '/cursos/ensino-medio', icon: GraduationCap, t: 'Ensino Médio', d: 'Prepare-se para novas oportunidades acadêmicas e profissionais.' },
]

const badge = 'absolute z-10 flex animate-float items-center gap-2 rounded-2xl border border-white/10 bg-white/95 px-2.5 py-2 shadow-card sm:gap-3 sm:px-4 sm:py-3'

function HeroVisual({ institutionReady }: { institutionReady: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-electric/40 via-transparent to-sun/30 blur-3xl" aria-hidden />
      <div className="relative py-4">
        <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" aria-hidden />
        <div className="absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" aria-hidden />
        <PhoneChat />
      </div>
      <div className={`${badge} -top-8 -left-1 lg:-left-4`}>
        <span className="grid h-7 w-7 place-items-center sm:h-9 sm:w-9 rounded-xl bg-whatsapp/15 text-whatsapp"><MessageCircle className="h-5 w-5" /></span>
        <div>
          <p className="text-[10px] font-medium text-navy/55 sm:text-[11px]">Atendimento</p>
          <p className="text-xs font-bold text-navy sm:text-sm">pelo WhatsApp</p>
        </div>
      </div>
      <div className={`${badge} -right-2 bottom-24 [animation-delay:1.5s] lg:-right-6`}>
        <span className="grid h-7 w-7 place-items-center sm:h-9 sm:w-9 rounded-xl bg-electric/10 text-electric"><ShieldCheck className="h-5 w-5" /></span>
        <div>
          <p className="text-[10px] font-medium text-navy/55 sm:text-[11px]">{institutionReady ? 'Instituição' : 'Seus dados'}</p>
          <p className="text-xs font-bold text-navy sm:text-sm">{institutionReady ? 'autorizada' : 'protegidos'}</p>
        </div>
      </div>
    </div>
  )
}

export function Hero() {
  const { settings, institutionReady } = useSiteSettings()
  const { openLead } = useExpressLead()
  const copy = settings.presell_copy ?? {}
  const headline = copy.headline || copy.hero_title
  const subheadline = copy.subheadline || copy.hero_subtitle
    || 'Ensino Fundamental e Ensino Médio. Descubra as possibilidades para concluir sua trajetória escolar e conquistar novas oportunidades.'

  return (
    <section id="topo" className="relative overflow-hidden bg-navy pb-12 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-electric/25 blur-[120px]" aria-hidden />
      <div className="absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-sun/15 blur-[100px]" aria-hidden />

      <div className="container-x relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="flex flex-col">
          <a
            href="#ensino-medio-online"
            className="group inline-flex items-center gap-2 self-start rounded-full border border-sun/40 bg-sun/10 py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white transition hover:bg-sun/20 sm:text-sm"
          >
            <span className="whitespace-nowrap rounded-full bg-sun px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-navy sm:text-xs">Ensino Médio</span>
            <span>{institutionReady ? 'Conheça a prova online' : 'Veja como concluir'}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-sun transition group-hover:translate-x-0.5" />
          </a>
          <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] text-white sm:text-6xl lg:text-[4.2rem]">
            {headline || (
              <>
                SEU FUTURO <br className="hidden sm:block" />
                <span className="text-gradient-sun animate-shine">NÃO PODE ESPERAR!</span>
              </>
            )}
          </h1>
          <p className="mt-5 font-display text-lg font-bold uppercase text-white/90 sm:text-2xl">
            Conclua seus estudos e abra novas portas!
          </p>
          <p className="mt-4 max-w-xl text-base text-white/65 sm:text-lg">
            {subheadline}
          </p>

          <div className="mt-8 hidden gap-3 sm:grid-cols-2 lg:grid">
            {tiles.map(({ to, icon: Icon, t, d }) => (
              <Link
                key={t}
                to={to}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur transition hover:border-electric/60 hover:bg-white/[0.07]"
              >
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-electric/20 blur-2xl transition group-hover:bg-electric/40" />
                <div className="relative flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-electric text-white shadow-blue">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-extrabold uppercase text-white">{t}</h2>
                    <p className="mt-1 text-sm leading-snug text-white/65">{d}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div id="hero-cta" className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/comecar" className={ctaClass('primary', 'lg')}>
              Quero concluir meus estudos <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
            </Link>
            <button type="button" onClick={() => openLead({ source: 'hero-whatsapp' })} className={ctaClass('secondary', 'lg')}>
              Falar com um consultor <WhatsAppIcon className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-3 text-center text-sm font-medium text-white/75 sm:text-left">
            4 perguntas rápidas para saber o seu caminho. Sem compromisso.
          </p>
          {Narration && (
            <Suspense fallback={<div className="mt-5 h-[60px]" />}>
              <Narration />
            </Suspense>
          )}
        </div>

        <HeroVisual institutionReady={institutionReady} />
      </div>
    </section>
  )
}
