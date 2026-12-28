import { Quote } from 'lucide-react'
import { useTestimonials } from '../lib/useTestimonials'
import { SectionTitle } from './ui'

export function Testimonials() {
  const items = useTestimonials()
  if (items.length === 0) return null

  return (
    <section id="depoimentos" className="relative overflow-hidden bg-mist py-14 sm:py-28">
      <div className="container-x relative">
        <SectionTitle
          eyebrow="Depoimentos"
          title={<>Nunca é tarde para <span className="text-electric">recomeçar</span></>}
          subtitle="Depoimentos publicados com autorização."
        />
        <div className="grid gap-4 md:grid-cols-3 md:gap-6">
          {items.map((item) => (
            <figure key={item.nome + item.texto} className="rounded-[28px] bg-white p-6 shadow-card">
              <Quote className="h-8 w-8 text-electric/20" />
              <blockquote className="mt-4 text-[16px] font-medium leading-relaxed text-navy/80">“{item.texto}”</blockquote>
              <figcaption className="mt-6 border-t border-navy/5 pt-5">
                <p className="font-bold text-navy">{item.nome}</p>
                <p className="text-sm font-medium text-electric">{item.etapa}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
