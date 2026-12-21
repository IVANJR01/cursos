import { useState } from 'react'
import { ArrowRight, BookOpen, GraduationCap, MessageCircle, ShieldCheck } from 'lucide-react'
import { HERO_IMAGE, OFERTA_MEDIO } from '../config/site'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { CTAButton, WhatsAppIcon } from './ui'
import { PhoneChat } from './PhoneChat'

function HeroVisual() {
  const [imgOk, setImgOk] = useState(true)
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-6 rounded-[40px] bg-gradient-to-tr from-electric/40 via-transparent to-sun/30 blur-3xl" aria-hidden />
      {imgOk ? (
        <div className="relative aspect-[4/5] overflow-hidden rounded-[32px] border border-white/10 bg-navy-800 shadow-2xl">
          <img
            src={HERO_IMAGE}
            alt="Pessoa adulta comemorando a conclusão dos estudos segurando um diploma"
            width={800}
            height={1000}
            loading="eager"
            decoding="async"
            onError={() => setImgOk(false)}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-navy/80 to-transparent" />
        </div>
      ) : (
        <div className="relative py-4">
          <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" aria-hidden />
          <div className="absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" aria-hidden />
          <PhoneChat />
        </div>
      )}

      <div className="absolute -left-2 top-[40%] z-10 hidden sm:flex animate-float items-center gap-3 rounded-2xl border border-white/10 bg-white/95 px-4 py-3 shadow-card sm:-left-8">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-whatsapp/15 text-whatsapp">
          <MessageCircle className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[11px] font-medium text-navy/55">Atendimento</p>
          <p className="text-sm font-bold text-navy">pelo WhatsApp</p>
        </div>
      </div>
      <div className="absolute -right-2 bottom-24 z-10 hidden sm:flex animate-float items-center gap-3 rounded-2xl border border-white/10 bg-white/95 px-4 py-3 shadow-card [animation-delay:1.5s] sm:-right-6">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-electric/10 text-electric">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[11px] font-medium text-navy/55">Instituição</p>
          <p className="text-sm font-bold text-navy">a confirmar</p>
        </div>
      </div>
    </div>
  )
}

export function Hero() {
  const { institutionReady } = useSiteSettings()
  return (
    <section id="topo" className="relative overflow-hidden bg-navy pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <div className="absolute inset-0 grid-bg" aria-hidden />
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-electric/25 blur-[120px]" aria-hidden />
      <div className="absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-sun/15 blur-[100px]" aria-hidden />

      <div className="container-x relative grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="flex flex-col">
          <a
            href="#ensino-medio-online"
            className="group inline-flex items-center gap-2 self-start rounded-full border border-sun/40 bg-sun/10 py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white transition hover:bg-sun/20 sm:text-sm"
          >
            <span className="whitespace-nowrap rounded-full bg-sun px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-navy sm:text-xs">Ensino Médio</span>
            <span>{institutionReady ? `Prova online · certificado em até ${OFERTA_MEDIO.prazoDiasUteis} dias úteis` : 'Orientação para concluir o Ensino Médio'}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-sun transition group-hover:translate-x-0.5" />
          </a>
          <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] text-white sm:text-6xl lg:text-[4.2rem]">
            SEU FUTURO <br className="hidden sm:block" />
            <span className="text-gradient-sun animate-shine">NÃO PODE ESPERAR!</span>
          </h1>
          <p className="mt-5 font-display text-lg font-bold uppercase text-white/90 sm:text-2xl">
            Conclua seus estudos e abra novas portas!
          </p>
          <p className="mt-4 max-w-xl text-base text-white/65 sm:text-lg">
            Ensino Fundamental e Ensino Médio. Descubra as possibilidades para concluir sua trajetória escolar e conquistar novas oportunidades.
          </p>

          <div className="order-last mt-8 grid gap-3 sm:grid-cols-2 lg:order-none">
            {[
              { icon: BookOpen, t: 'Ensino Fundamental', d: 'Uma nova oportunidade para continuar sua jornada.' },
              { icon: GraduationCap, t: 'Ensino Médio', d: 'Prepare-se para novas oportunidades acadêmicas e profissionais.' },
            ].map(({ icon: Icon, t, d }) => (
              <a
                key={t}
                href="#etapas"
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
              </a>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <CTAButton source="hero-principal" href="/cursos" size="lg" icon={<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />}>
              Quero concluir meus estudos
            </CTAButton>
            <CTAButton source="hero-consultor" href="/#contato" variant="secondary" size="lg" icon={<WhatsAppIcon className="h-5 w-5" />}>
              Falar com um consultor
            </CTAButton>
          </div>
        </div>

        <HeroVisual />
      </div>
    </section>
  )
}
