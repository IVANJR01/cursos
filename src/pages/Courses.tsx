import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PublicShell } from './PublicShell'

type Course = { id: string; slug: string; title: string; summary: string; stage: string; checkoutAvailable: boolean }

const stageLabel: Record<string, string> = {
  fundamental: 'Ensino Fundamental',
  medio: 'Ensino Médio',
}

export function Courses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setCourses([
        { id: 'local-fundamental', slug: 'ensino-fundamental', title: 'Ensino Fundamental', summary: 'Orientação para conclusão do Ensino Fundamental.', stage: 'fundamental', checkoutAvailable: false },
        { id: 'local-medio', slug: 'ensino-medio', title: 'Ensino Médio', summary: 'Orientação para conclusão do Ensino Médio.', stage: 'medio', checkoutAvailable: false },
      ])
      setError('O catálogo completo será carregado quando o Supabase do novo projeto estiver configurado.')
      return
    }
    const client = supabase
    void (async () => {
      const { data, error: err } = await client.from('courses').select('id, slug, title, summary, stage').eq('published', true).order('sort_order')
      if (err) {
        setError('Não foi possível carregar os cursos.')
        return
      }
      const next: Course[] = []
      for (const row of data ?? []) {
        const { data: offer } = await client.from('offers').select('slug').eq('course_id', row.id).eq('active', true).maybeSingle()
        let checkoutAvailable = false
        if (offer?.slug) {
          const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
          checkoutAvailable = Boolean(status?.checkout_available) && Number(status?.price_cents ?? 0) > 0
        }
        next.push({ ...row, checkoutAvailable })
      }
      setCourses(next)
    })()
  }, [])

  return (
    <PublicShell title="Cursos">
      {error && <p className="mb-4 text-sm text-navy/70">{error}</p>}
      <ul className="grid gap-4">
        {courses.map((course) => (
          <li key={course.slug} className="rounded-3xl bg-white p-6 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wider text-electric">{stageLabel[course.stage] ?? course.stage}</p>
            <h2 className="mt-1 text-xl font-extrabold text-navy">{course.title}</h2>
            <p className="mt-2 text-sm text-navy/70">{course.summary}</p>
            <div className="mt-4 flex flex-wrap gap-4">
              <Link to={`/cursos/${course.slug}`} className="font-bold text-electric">Ver detalhes</Link>
              <Link to={course.checkoutAvailable ? `/matricula/${course.slug}` : '/#contato'} className="font-bold text-navy">
                {course.checkoutAvailable ? 'Pré-matrícula' : 'Pedir orientação'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </PublicShell>
  )
}
