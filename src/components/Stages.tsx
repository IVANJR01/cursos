import { ArrowUpRight, BookOpen, Check, GraduationCap } from 'lucide-react'
import { usePresell } from '../catalog/PresellContext'
import { CTAButton, SectionTitle } from './ui'

export function Stages() {
  const { courses } = usePresell()
  return (
    <section id="etapas" className="bg-white py-14 sm:py-28">
      <div className="container-x">
        <SectionTitle
          eyebrow="Etapas de ensino"
          title="Escolha a etapa que você quer concluir"
          subtitle="Duas etapas, um mesmo objetivo: abrir novas portas para o seu futuro."
        />
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {courses.map((course, index) => {
            const medio = course.stage === 'medio'
            const Icon = medio ? GraduationCap : BookOpen
            const href = course.checkoutAvailable ? `/matricula/${course.slug}` : '/#contato'
            return (
              <article
                key={course.slug}
                className={`reveal relative overflow-hidden rounded-[32px] p-6 text-white sm:p-10 ${medio ? 'bg-navy shadow-soft' : 'bg-gradient-to-br from-electric via-electric-600 to-navy-700 shadow-blue'}`}
                style={{ transitionDelay: `${index * 120}ms` }}
              >
                <span className={`relative grid h-14 w-14 place-items-center rounded-2xl ${medio ? 'bg-sun text-navy' : 'bg-white/15'}`}>
                  <Icon className="h-7 w-7" />
                </span>
                <h3 className="relative mt-6 text-[1.7rem] font-extrabold leading-tight sm:text-4xl">{course.title}</h3>
                <p className="relative mt-2 max-w-md text-base text-white/80 sm:mt-3 sm:text-lg">{course.summary}</p>
                <ul className="relative mt-6 space-y-2 text-[15px] text-white/85">
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> Orientação sobre requisitos e documentos</li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-sun" /> {course.checkoutAvailable ? 'Pré-matrícula disponível' : 'Atendimento antes de qualquer pagamento'}</li>
                </ul>
                <CTAButton source={`curso-${course.slug}`} href={href} variant={medio ? 'blue' : 'primary'} className="relative mt-8" icon={<ArrowUpRight className="h-5 w-5" />}>
                  {course.checkoutAvailable ? 'Pré-matrícula' : 'Pedir orientação'}
                </CTAButton>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
