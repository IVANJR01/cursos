import { ArrowUpRight, BookOpen, Check, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { formatOfferPrice } from '../lib/checkout'
import { SectionTitle, ctaClass } from './ui'

export function Stages() {
  const { courses } = usePresell()
  const { openLead } = useExpressLead()
  return (
    <section id="etapas" className="bg-white py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle
          eyebrow="Etapas de ensino"
          title="Escolha a etapa que você quer concluir"
          subtitle="Duas etapas, um mesmo objetivo: abrir novas portas para o seu futuro."
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {courses.map((course, index) => {
            const medio = course.stage === 'medio'
            const Icon = medio ? GraduationCap : BookOpen
            const price = formatOfferPrice(course.priceCents)
            return (
              <article
                key={course.slug}
                className={`reveal relative flex flex-col items-center overflow-hidden rounded-3xl p-3 pt-5 text-center text-white sm:items-start sm:rounded-[32px] sm:p-10 sm:text-left ${medio ? 'bg-navy shadow-soft' : 'bg-gradient-to-br from-electric via-electric-600 to-navy-700 shadow-blue'}`}
                style={{ transitionDelay: `${index * 120}ms` }}
              >
                {medio && <div className="absolute inset-0 grid-bg opacity-60" aria-hidden />}
                <div className={`absolute -right-16 -top-16 h-64 w-64 rounded-full ${medio ? 'bg-sun/20 blur-3xl' : 'bg-white/10 blur-2xl'}`} aria-hidden />
                <Icon className={`absolute -bottom-6 -right-6 h-48 w-48 ${medio ? 'text-sun/[0.08]' : 'text-white/[0.07]'}`} strokeWidth={1.2} aria-hidden />
                <span className={`relative grid h-14 w-14 place-items-center rounded-2xl ${medio ? 'bg-sun text-navy shadow-glow' : 'bg-white/15'}`}>
                  <Icon className="h-7 w-7" />
                </span>
                <h3 className="relative mb-4 mt-3 text-[15px] font-extrabold uppercase leading-tight min-[360px]:text-[17px] sm:mb-0 sm:mt-4 sm:text-3xl lg:text-4xl">{course.title}</h3>
                <p className="relative mt-3 hidden max-w-md text-lg text-white/80 sm:block">{course.summary}</p>
                <ul className="relative mb-5 mt-4 hidden space-y-2 text-[15px] sm:block text-white/85">
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> Orientação sobre requisitos e documentos</li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> {course.checkoutAvailable ? 'Matrícula pelo site' : 'Atendimento antes de qualquer pagamento'}</li>
                </ul>
                {price && <p className="relative mb-4 text-base font-extrabold text-sun sm:text-lg">{price}</p>}
                {course.checkoutAvailable ? (
                  <Link to={`/matricula/${course.slug}`} className={`relative mt-auto w-full !gap-1.5 !px-2 sm:w-auto sm:!px-6 ${ctaClass(medio ? 'blue' : 'primary')}`}>
                    Matricular <ArrowUpRight className="h-5 w-5" />
                  </Link>
                ) : (
                  <button type="button" onClick={() => openLead({ courseSlug: course.slug, source: `curso-${course.slug}` })} className={`relative mt-auto w-full !gap-1.5 !px-2 sm:w-auto sm:!px-6 ${ctaClass(medio ? 'blue' : 'primary')}`}>
                    Saiba mais <ArrowUpRight className="h-5 w-5" />
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
