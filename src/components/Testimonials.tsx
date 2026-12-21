import { useEffect, useState } from 'react'
import { Quote, Star } from 'lucide-react'
import type { Testimonial } from '../config/site'
import { supabase } from '../lib/supabase'
import { SectionTitle } from './ui'

/**
 * Enquanto não houver depoimentos reais em src/config/site.ts,
 * a página mostra estas HISTÓRIAS ILUSTRATIVAS, sempre com aviso visível.
 * Troque por depoimentos reais e autorizados assim que tiver.
 */
const ILUSTRATIVOS: Testimonial[] = [
  { nome: 'Carla, 38 anos', etapa: 'Ensino Médio', texto: 'Eu tinha vergonha de dizer que não terminei a escola. A orientação foi tão clara que finalmente tive coragem de começar.' },
  { nome: 'Roberto, 45 anos', etapa: 'Ensino Fundamental', texto: 'Parei no 6º ano para trabalhar na roça. Me explicaram tudo com paciência, cada documento, cada passo.' },
  { nome: 'Juliana, 29 anos', etapa: 'Ensino Médio', texto: 'Precisava do Ensino Médio para uma vaga. Tirei todas as dúvidas pelo WhatsApp, sem enrolação.' },
]

const colors = ['from-electric to-electric-600', 'from-sun to-sun-600', 'from-navy-700 to-navy']

function initials(n: string) {
  return n.split(/[ ,]/)[0].slice(0, 1).toUpperCase()
}

export function Testimonials() {
  const [published, setPublished] = useState<Testimonial[]>([])
  useEffect(() => {
    if (!supabase) return
    void supabase
      .from('testimonials')
      .select('author_name, stage_label, body')
      .eq('published', true)
      .eq('authorized', true)
      .then(({ data }) => {
        setPublished((data ?? []).map((row) => ({ nome: row.author_name, etapa: row.stage_label, texto: row.body })))
      })
  }, [])
  const real = published.length > 0
  const list = real ? published : ILUSTRATIVOS
  return (
    <section id="depoimentos" className="relative overflow-hidden bg-mist py-14 sm:py-28">
      <div className="absolute -right-32 top-10 h-80 w-80 rounded-full bg-electric/10 blur-3xl" aria-hidden />
      <div className="container-x relative">
        <SectionTitle
          eyebrow={real ? 'Depoimentos reais' : 'Histórias que inspiram'}
          title={<>Nunca é tarde para <span className="text-electric">recomeçar</span></>}
          subtitle={real ? 'Depoimentos publicados com autorização dos alunos.' : 'Situações como estas chegam até nós todos os dias.'}
        />
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
          {list.map((t, i) => (
            <figure
              key={t.nome}
              className={`reveal relative flex w-[82%] shrink-0 snap-center flex-col rounded-[28px] bg-white p-6 shadow-card sm:p-7 md:w-auto ${i === 1 ? 'md:-translate-y-4' : ''}`}
              style={{ transitionDelay: `${i * 90}ms` }}
            >
              <Quote className="absolute right-6 top-6 h-12 w-12 text-electric/10" />
              {real && (
                <div className="flex gap-0.5 text-sun" aria-label="5 estrelas">
                  {Array.from({ length: 5 }).map((_, k) => <Star key={k} className="h-4 w-4 fill-current" />)}
                </div>
              )}
              <blockquote className="mt-4 flex-1 text-[16px] font-medium leading-relaxed text-navy/80">“{t.texto}”</blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-navy/5 pt-5">
                {t.foto ? (
                  <img src={t.foto} alt={t.nome} width={48} height={48} loading="lazy" className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className={`grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br font-display text-lg font-extrabold text-white ${colors[i % 3]}`}>
                    {initials(t.nome)}
                  </span>
                )}
                <div>
                  <p className="font-bold text-navy">{t.nome}</p>
                  <p className="text-sm font-medium text-electric">{t.etapa}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-2 text-center text-xs font-semibold text-navy/40 md:hidden">Deslize para o lado →</p>
        {!real && (
          <p className="mx-auto mt-8 max-w-2xl text-center text-xs text-navy/50">
            * Histórias ilustrativas, com personagens fictícios, criadas para representar situações comuns. Não são depoimentos de alunos reais.
          </p>
        )}
      </div>
    </section>
  )
}
