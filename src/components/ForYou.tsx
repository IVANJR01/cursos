import { Briefcase, CheckCircle2, GraduationCap, Home, TrendingUp } from 'lucide-react'
import { SectionTitle } from './ui'

const items = [
  { icon: Briefcase, t: 'Perdeu uma vaga de emprego', d: 'porque o currículo pedia Ensino Médio completo.' },
  { icon: TrendingUp, t: 'Quer uma promoção', d: 'e o diploma é o que falta para crescer na empresa.' },
  { icon: GraduationCap, t: 'Sonha com faculdade ou curso técnico', d: 'e precisa concluir a etapa anterior primeiro.' },
  { icon: Home, t: 'Parou de estudar para trabalhar', d: 'ou cuidar da família, e quer retomar agora.' },
]

export function ForYou() {
  return (
    <section className="relative overflow-hidden bg-white py-14 sm:py-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionTitle
            center={false}
            eyebrow="Para quem é"
            title={<>Isso é para você que <span className="text-electric">não quer mais adiar</span></>}
            subtitle="Milhões de brasileiros adultos não concluíram a escola. Você não está sozinho, e ainda dá tempo."
          />
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-4">
          {items.map(({ icon: Icon, t, d }, i) => (
            <li
              key={t}
              className="reveal group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-mist p-4 transition sm:block sm:rounded-3xl sm:p-6 duration-300 hover:-translate-y-1 hover:bg-navy"
              style={{ transitionDelay: `${i * 70}ms` }}
            >
              <div className="flex shrink-0 items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-electric shadow-card transition group-hover:bg-electric group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <CheckCircle2 className="hidden h-6 w-6 text-electric/30 transition group-hover:text-sun sm:block" />
              </div>
              <div><h3 className="text-base font-bold leading-snug sm:mt-5 sm:text-lg text-navy transition group-hover:text-white">{t}</h3>
              <p className="mt-0.5 text-sm text-navy/60 transition group-hover:text-white/70 sm:mt-1 sm:text-[15px]">{d}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
