import { ArrowUpRight, BookOpen, Check, GraduationCap } from 'lucide-react'
import { MESSAGES } from '../lib/whatsapp'
import { CTAButton, SectionTitle } from './ui'

export function Stages() {
  return (
    <section id="etapas" className="bg-white py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle
          eyebrow="Etapas de ensino"
          title="Escolha a etapa que você quer concluir"
          subtitle="Duas etapas, um mesmo objetivo: abrir novas portas para o seu futuro."
        />
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {/* FUNDAMENTAL */}
          <article className="reveal relative overflow-hidden rounded-[32px] bg-gradient-to-br from-electric via-electric-600 to-navy-700 p-6 text-white shadow-blue sm:p-10">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
            <BookOpen className="absolute -bottom-6 -right-6 h-48 w-48 text-white/[0.07]" strokeWidth={1.2} />
            <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
              <BookOpen className="h-7 w-7" />
            </span>
            <h3 className="relative mt-6 text-[1.7rem] font-extrabold leading-tight sm:text-4xl">ENSINO FUNDAMENTAL</h3>
            <p className="relative mt-2 max-w-md text-base sm:mt-3 sm:text-lg text-white/80">
              Retome sua trajetória escolar e descubra as opções disponíveis para concluir essa etapa.
            </p>
            <ul className="relative mt-6 space-y-2 text-[15px] text-white/85">
              {['Análise da sua situação escolar', 'Orientação sobre requisitos e documentos'].map((x) => (
                <li key={x} className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> {x}</li>
              ))}
            </ul>
            <CTAButton source="saiba-mais-fundamental" message={MESSAGES.fundamental} className="relative mt-8" icon={<ArrowUpRight className="h-5 w-5" />}>
              Saiba mais
            </CTAButton>
          </article>

          {/* MÉDIO */}
          <article className="reveal relative overflow-hidden rounded-[32px] bg-navy p-6 text-white shadow-soft [transition-delay:120ms] sm:p-10">
            <div className="absolute inset-0 grid-bg opacity-60" />
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sun/20 blur-3xl" />
            <GraduationCap className="absolute -bottom-6 -right-6 h-48 w-48 text-sun/[0.08]" strokeWidth={1.2} />
            <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-sun text-navy shadow-glow">
              <GraduationCap className="h-7 w-7" />
            </span>
            <h3 className="relative mt-6 text-[1.7rem] font-extrabold leading-tight sm:text-4xl">ENSINO <span className="text-sun">MÉDIO</span></h3>
            <p className="relative mt-2 max-w-md text-base sm:mt-3 sm:text-lg text-white/75">
              Conclua essa importante etapa e prepare-se para novas oportunidades.
            </p>
            <ul className="relative mt-6 space-y-2 text-[15px] text-white/85">
              {['Informações sobre as modalidades', 'Acompanhamento durante o processo'].map((x) => (
                <li key={x} className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> {x}</li>
              ))}
            </ul>
            <CTAButton source="saiba-mais-medio" message={MESSAGES.medio} variant="blue" className="relative mt-8" icon={<ArrowUpRight className="h-5 w-5" />}>
              Saiba mais
            </CTAButton>
          </article>
        </div>
      </div>
    </section>
  )
}
