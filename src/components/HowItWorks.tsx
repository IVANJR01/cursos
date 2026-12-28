import { ClipboardCheck, FileUp, GraduationCap, Wallet } from 'lucide-react'
import { SectionTitle } from './ui'

const steps = [
  { n: '01', icon: GraduationCap, t: 'Escolha a etapa', d: 'Informe se o interesse é Ensino Fundamental ou Ensino Médio e envie seus dados.' },
  { n: '02', icon: Wallet, t: 'Pagamento e conferência', d: 'Você paga pelo meio combinado e envia o comprovante. A equipe confere antes de seguir.' },
  { n: '03', icon: FileUp, t: 'Envio de documentos', d: 'Depois da conferência, os documentos pedidos são enviados na Área do Aluno.' },
  { n: '04', icon: ClipboardCheck, t: 'Prova e certificado', d: 'A prova segue as regras da instituição responsável. O certificado depende da aprovação e é emitido por ela.' },
]

export function HowItWorks() {
  return (
    <section id="como-funciona" className="relative overflow-hidden bg-mist py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle eyebrow="Passo a passo" title="Como funciona" subtitle="Simples, transparente e no seu ritmo." />

        <ol className="relative grid gap-5 lg:grid-cols-4 lg:gap-6">
          {/* linha conectora: vertical no celular, horizontal no computador */}
          <div className="absolute bottom-8 left-[27px] top-8 w-[3px] rounded-full bg-gradient-to-b from-electric via-electric/60 to-sun lg:bottom-auto lg:left-[12%] lg:right-[12%] lg:top-[27px] lg:h-[3px] lg:w-auto lg:bg-gradient-to-r" aria-hidden />
          {steps.map(({ n, icon: Icon, t, d }, i) => (
            <li key={n} className="reveal relative flex gap-5 lg:flex-col lg:items-center lg:text-center" style={{ transitionDelay: `${i * 100}ms` }}>
              <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-navy font-display text-lg font-extrabold text-sun shadow-card ring-4 ring-mist">
                {n}
              </span>
              <div className="flex-1 rounded-2xl border border-navy/5 bg-white p-4 shadow-card sm:rounded-3xl sm:p-6 lg:mt-2 lg:w-full">
                <Icon className="hidden h-6 w-6 text-electric sm:block lg:mx-auto" />
                <h3 className="text-base sm:mt-3 sm:text-lg font-bold text-navy">{t}</h3>
                <p className="mt-1 text-[15px] text-navy/60">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
