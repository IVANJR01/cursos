import { ClipboardList, Compass, FileCheck2, Layers, UserRound } from 'lucide-react'
import { SectionTitle, WhatsAppIcon } from './ui'

const items = [
  { icon: UserRound, t: 'Atendimento personalizado', d: 'Cada história é única. Analisamos a sua situação escolar com atenção.' },
  { icon: Compass, t: 'Orientação durante o processo', d: 'Você sabe exatamente qual é o próximo passo, do início ao fim.' },
  { icon: FileCheck2, t: 'Informações claras sobre documentação', d: 'Explicamos quais documentos são pedidos, sem letras miúdas.' },
  { icon: Layers, t: 'Modalidades de conclusão disponíveis', d: 'Conheça as opções da sua etapa. Os dados oficiais aparecem quando estiverem cadastrados.' },
  { icon: WhatsAppIcon, t: 'Suporte pelo WhatsApp', d: 'Tire dúvidas de forma rápida, direto pelo celular.' },
  { icon: ClipboardList, t: 'Transparência sobre requisitos', d: 'Você conhece as regras antes de começar, conforme a legislação.' },
]

export function Benefits() {
  return (
    <section id="beneficios" className="relative bg-mist py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle
          eyebrow="Por que falar com a gente"
          title={<>SEU PRÓXIMO CAPÍTULO <span className="text-electric">COMEÇA AGORA!</span></>}
          subtitle="Orientação humana e clara para você entender o caminho certo para a sua situação."
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6">
          {items.map(({ icon: Icon, t, d }, i) => (
            <article
              key={t}
              style={{ transitionDelay: `${i * 70}ms` }}
              className="reveal group relative overflow-hidden rounded-3xl border border-navy/5 bg-white p-4 shadow-card sm:p-7 transition-shadow duration-300 hover:shadow-soft"
            >
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-electric/0 blur-2xl transition duration-500 group-hover:bg-electric/15" />
              <span className="relative grid h-11 w-11 place-items-center rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl bg-gradient-to-br from-electric to-electric-600 text-white shadow-blue">
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <h3 className="relative mt-3 text-[15px] font-bold leading-snug text-navy sm:mt-6 sm:text-lg">{t}</h3>
              <p className="relative mt-2 hidden text-[15px] leading-relaxed text-navy/60 sm:block">{d}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
