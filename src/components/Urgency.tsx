import { ArrowRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Urgency() {
  return (
    <section className="relative overflow-hidden bg-sun py-16 sm:py-20">
      <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-white/40 blur-3xl" aria-hidden />
      <div className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-sun-600/60 blur-3xl" aria-hidden />
      <div className="container-x relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="reveal max-w-3xl">
          <span className="eyebrow border-navy/20 bg-navy/5 text-navy"><Clock className="h-3.5 w-3.5" /> Não deixe para depois</span>
          <h2 className="mt-4 text-3xl font-extrabold leading-[1.15] text-navy sm:text-4xl lg:text-[2.75rem]">
            QUANTO ANTES VOCÊ COMEÇAR, MAIS PERTO ESTARÁ DO SEU OBJETIVO!
          </h2>
          <p className="mt-4 text-base text-navy/75 sm:text-lg">
            Não deixe seus planos para depois. Converse com nossa equipe e descubra as possibilidades disponíveis para sua situação.
          </p>
        </div>
        <Link to="/comecar" className="btn-dark w-full shrink-0 sm:w-auto">
          Ver meu caminho <ArrowRight className="h-5 w-5 text-sun" />
        </Link>
      </div>
    </section>
  )
}
