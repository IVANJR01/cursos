import { useEffect, useState } from 'react'
import { Quote } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { SectionTitle } from './ui'

type Item = { nome: string; etapa: string; texto: string }

export function Testimonials() {
  const [items, setItems] = useState<Item[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setLoaded(true)
      return
    }
    void supabase
      .from('testimonials')
      .select('author_name, stage_label, body')
      .eq('is_published', true)
      .eq('consent_granted', true)
      .then(({ data, error }) => {
        if (error) setItems([])
        else setItems((data ?? []).map((row) => ({ nome: row.author_name, etapa: row.stage_label, texto: row.body })))
        setLoaded(true)
      })
  }, [])

  if (!loaded || items.length === 0) return null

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
