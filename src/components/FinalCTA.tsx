import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { ctaClass } from './ui'

export function FinalCTA() {
  const { courses } = usePresell()
  const { openLead } = useExpressLead()
  const openCourse = courses.find((course) => course.checkoutAvailable)

  return (
    <section className="bg-white px-4 py-16 sm:py-24">
      <div className="reveal relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-gradient-to-br from-electric via-electric-600 to-navy px-6 py-16 text-center shadow-blue sm:px-12 sm:py-24">
        <div className="absolute inset-0 grid-bg opacity-60" aria-hidden />
        <div className="absolute -top-24 left-1/2 h-72 w-[600px] -translate-x-1/2 rounded-full bg-sun/35 blur-[100px]" aria-hidden />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-navy/60 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-3xl">
          <h2 className="text-3xl font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            CHEGOU A HORA DE <span className="text-sun">INVESTIR NO SEU FUTURO!</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/85 sm:text-xl">
            Não deixe que uma etapa inacabada impeça você de buscar seus objetivos.
          </p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            {openCourse ? (
              <Link to={`/matricula/${openCourse.slug}`} className={ctaClass('primary', 'lg')}>
                Ir para a matrícula <ArrowRight className="h-5 w-5" />
              </Link>
            ) : (
              <button type="button" onClick={() => openLead({ source: 'cta-final' })} className={ctaClass('primary', 'lg')}>
                Quero começar <ArrowRight className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={() => openLead({ source: 'cta-final-duvida' })} className={ctaClass('secondary', 'lg')}>
              Tirar uma dúvida
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
