import { ClipboardCheck, FileUp, GraduationCap, Wallet } from 'lucide-react'
import { SectionTitle } from './ui'

const steps = [
  { n: '01', icon: GraduationCap, t: 'Escolha a etapa', d: 'Informe se o interesse é Ensino Fundamental ou Ensino Médio e envie seus dados.' },
  { n: '02', icon: Wallet, t: 'Pagamento e conferência', d: 'Quando houver preço e meio ativo, você paga e envia o comprovante. A equipe confere antes de seguir.' },
  { n: '03', icon: FileUp, t: 'Envio de documentos', d: 'Depois da conferência, os documentos pedidos são enviados na Área do Aluno.' },
  { n: '04', icon: ClipboardCheck, t: 'Prova e certificado', d: 'A prova é liberada conforme as regras cadastradas. O certificado, quando houver, segue o acompanhamento da instituição.' },
]

export function HowItWorks() {
  return (
    <section id="como-funciona" className="bg-mist py-14 sm:py-20">
      <div className="container-x">
        <SectionTitle eyebrow="Passo a passo" title="Como funciona" subtitle="Do primeiro contato até a liberação da prova e o acompanhamento do certificado." />
        <ol className="relative grid gap-4 lg:grid-cols-4">
          <div className="absolute bottom-8 left-[27px] top-8 w-[3px] rounded-full bg-electric/30 lg:bottom-auto lg:left-[12%] lg:right-[12%] lg:top-[27px] lg:h-[3px] lg:w-auto" aria-hidden />
          {steps.map(({ n, icon: Icon, t, d }) => (
            <li key={n} className="relative flex gap-4 lg:flex-col lg:items-center lg:text-center">
              <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-navy font-display text-lg font-extrabold text-sun ring-4 ring-mist">
                {n}
              </span>
              <div className="flex-1 rounded-2xl border border-navy/5 bg-white p-4 shadow-card lg:mt-2 lg:w-full">
                <Icon className="hidden h-6 w-6 text-electric lg:mx-auto lg:block" />
                <h3 className="text-base font-bold text-navy lg:mt-3">{t}</h3>
                <p className="mt-1 text-[15px] text-navy/70">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
