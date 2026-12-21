import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PublicShell } from './PublicShell'

type Course = { slug: string; title: string; summary: string; stage: string }

export function Courses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setCourses([
        { slug: 'ensino-fundamental', title: 'Ensino Fundamental', summary: 'Orientação para conclusão do Ensino Fundamental.', stage: 'fundamental' },
        { slug: 'ensino-medio', title: 'Ensino Médio', summary: 'Orientação para conclusão do Ensino Médio.', stage: 'medio' },
      ])
      setError('O catálogo completo será carregado quando o Supabase do novo projeto estiver configurado.')
      return
    }
    void supabase
      .from('courses')
      .select('slug, title, summary, stage')
      .eq('published', true)
      .order('sort_order')
      .then(({ data, error: err }) => {
        if (err) setError('Não foi possível carregar os cursos.')
        else setCourses((data as Course[]) ?? [])
      })
  }, [])

  return (
    <PublicShell title="Cursos">
      {error && <p className="text-sm text-navy/70">{error}</p>}
      <ul className="grid gap-4">
        {courses.map((course) => (
          <li key={course.slug} className="rounded-3xl bg-white p-6 shadow-card">
            <h2 className="text-xl font-extrabold text-navy">{course.title}</h2>
            <p className="mt-2 text-sm text-navy/70">{course.summary}</p>
            <Link to={`/cursos/${course.slug}`} className="mt-4 inline-block font-bold text-electric">
              Ver detalhes
            </Link>
          </li>
        ))}
      </ul>
    </PublicShell>
  )
}
