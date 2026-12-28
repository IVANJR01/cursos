import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePresell } from '../catalog/PresellContext'
import { useExpressLead } from '../conversion/ExpressLeadContext'

export function FinalCTA() {
  const { courses } = usePresell()
  const { openLead } = useExpressLead()
  const openCourse = courses.find((course) => course.checkoutAvailable)

  return (
    <section className="bg-navy px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="font-extrabold text-white">Pronto para o próximo passo?</h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-white/85">
          {openCourse
            ? 'Faça sua matrícula pelo site ou tire suas dúvidas com a equipe antes de decidir.'
            : 'Deixe seu contato. A equipe explica os requisitos, os valores e os próximos passos.'}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {openCourse ? (
            <Link to={`/matricula/${openCourse.slug}`} className="btn-touch inline-flex items-center justify-center gap-2 rounded-2xl bg-sun px-6 font-extrabold text-navy">
              Ir para a matrícula <ArrowRight className="h-5 w-5" />
            </Link>
          ) : (
            <button type="button" onClick={() => openLead({ source: 'cta-final' })} className="btn-touch inline-flex items-center justify-center gap-2 rounded-2xl bg-sun px-6 font-extrabold text-navy">
              Pedir atendimento <ArrowRight className="h-5 w-5" />
            </button>
          )}
          <button type="button" onClick={() => openLead({ source: 'cta-final-duvida' })} className="btn-touch inline-flex items-center justify-center rounded-2xl border border-white/25 px-6 font-bold text-white">
            Tirar dúvida no WhatsApp
          </button>
        </div>
      </div>
    </section>
  )
}
