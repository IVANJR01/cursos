import { ClipboardCheck, FileUp, GraduationCap, Wallet } from 'lucide-react'
import { SectionTitle } from './ui'

const steps = [
  { n: '01', icon: GraduationCap, t: 'Escolha a etapa', d: 'Fundamental ou Médio. Depois, envie seus dados.' },
  { n: '02', icon: Wallet, t: 'Pagamento', d: 'Pague à vista ou parcelado no cartão. A matrícula é liberada quando o pagamento for aprovado.' },
  { n: '03', icon: FileUp, t: 'Envio de documentos', d: 'Envie os documentos pedidos pela Área do Aluno.' },
  { n: '04', icon: ClipboardCheck, t: 'Prova e certificado', d: 'A instituição define as regras da prova e emite o certificado se você for aprovado.' },
]

export function HowItWorks() {
  return (
    <section id="como-funciona" className="relative overflow-hidden bg-white py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle eyebrow="Passo a passo" title="Como funciona" subtitle="Simples, transparente e no seu ritmo." />

        <ol className="relative grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {/* linha conectora, só no computador */}
          <div className="absolute left-[12%] right-[12%] top-[27px] hidden h-[3px] rounded-full bg-gradient-to-r from-electric via-electric/60 to-sun lg:block" aria-hidden />
          {steps.map(({ n, icon: Icon, t, d }, i) => (
            <li key={n} className="reveal relative flex flex-col items-center text-center" style={{ transitionDelay: `${i * 100}ms` }}>
              <span className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-navy font-display text-base font-extrabold text-sun shadow-card ring-4 ring-white lg:h-14 lg:w-14 lg:text-lg">
                {n}
              </span>
              <div className="-mt-5 w-full flex-1 rounded-2xl border border-navy/5 bg-white px-3 pb-4 pt-7 shadow-card sm:rounded-3xl sm:px-6 sm:pb-6 lg:mt-2 lg:pt-6">
                <Icon className="mx-auto h-6 w-6 text-electric" />
                <h3 className="mt-2 text-[15px] font-bold leading-snug text-navy sm:mt-3 sm:text-lg">{t}</h3>
                <p className="mt-1 text-[13px] leading-snug text-navy/60 sm:text-[15px]">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
