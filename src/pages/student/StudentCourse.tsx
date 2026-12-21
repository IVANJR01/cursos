import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { renderSafeMarkdown, safeHttpUrl, videoEmbedUrl } from '../../lib/safeContent'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Lesson = { id: string; title: string; content: string; content_kind: string; content_url: string; sort_order: number; module_id: string }
type Module = { id: string; title: string; sort_order: number }

export function StudentCourse() {
  const { enrollmentId = '' } = useParams()
  const { profile } = useAuth()
  const [modules, setModules] = useState<Module[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [done, setDone] = useState<string[]>([])
  const [current, setCurrent] = useState<Lesson | null>(null)
  const [message, setMessage] = useState('Carregando…')

  useEffect(() => {
    if (!supabase || !profile || !enrollmentId) return
    const client = supabase
    void (async () => {
      const { data: enrollment } = await client.from('enrollments').select('id, course_id, status').eq('id', enrollmentId).eq('profile_id', profile.id).maybeSingle()
      if (!enrollment) {
        setMessage('Matrícula não encontrada.')
        return
      }
      if (!['ativa', 'concluida'].includes(enrollment.status)) {
        setMessage('As aulas abrem depois que o pagamento é confirmado.')
        return
      }
      const { data: moduleRows } = await client.from('modules').select('id, title, sort_order').eq('course_id', enrollment.course_id).eq('published', true).order('sort_order')
      const ids = (moduleRows ?? []).map((row) => row.id)
      const { data: lessonRows } = ids.length
        ? await client.from('lessons').select('id, title, content, content_kind, content_url, sort_order, module_id').in('module_id', ids).eq('published', true).order('sort_order')
        : { data: [] }
      const { data: progress } = await client.from('lesson_progress').select('lesson_id').eq('profile_id', profile.id)
      setModules((moduleRows ?? []) as Module[])
      setLessons((lessonRows ?? []) as Lesson[])
      setDone((progress ?? []).map((row) => row.lesson_id))
      setCurrent(((lessonRows ?? []) as Lesson[])[0] ?? null)
      setMessage((lessonRows ?? []).length ? '' : 'Ainda não há aulas publicadas neste curso.')
    })()
  }, [enrollmentId, profile])

  const grouped = useMemo(() => modules.map((module) => ({
    ...module,
    lessons: lessons.filter((lesson) => lesson.module_id === module.id),
  })), [modules, lessons])

  const toggle = async (lesson: Lesson) => {
    if (!supabase || !profile) return
    if (done.includes(lesson.id)) {
      const { error } = await supabase.from('lesson_progress').delete().eq('profile_id', profile.id).eq('lesson_id', lesson.id)
      if (!error) setDone((prev) => prev.filter((id) => id !== lesson.id))
    } else {
      const { error } = await supabase.from('lesson_progress').insert({ profile_id: profile.id, lesson_id: lesson.id })
      if (!error) setDone((prev) => [...prev, lesson.id])
    }
  }

  const embed = current?.content_kind === 'video' ? videoEmbedUrl(current.content_url) : null
  const fileUrl = current && (current.content_kind === 'pdf' || current.content_kind === 'link') ? safeHttpUrl(current.content_url) : null

  return (
    <StudentShell title="Aulas">
      {message && <p className="text-navy/70">{message}</p>}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-4">
          {grouped.map((module) => (
            <div key={module.id} className="rounded-2xl bg-white p-4 shadow-card">
              <p className="font-bold text-navy">{module.title}</p>
              <ul className="mt-2 space-y-1">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <button type="button" className={`text-left text-sm ${current?.id === lesson.id ? 'font-bold text-electric' : 'text-navy/70'}`} onClick={() => setCurrent(lesson)}>
                      {done.includes(lesson.id) ? '✓ ' : ''}{lesson.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </aside>
        {current && (
          <article className="rounded-3xl bg-white p-5 shadow-card">
            <h2 className="text-2xl font-extrabold text-navy">{current.title}</h2>
            {embed && <iframe title={current.title} src={embed} className="mt-4 aspect-video w-full rounded-2xl" sandbox="allow-scripts allow-same-origin allow-presentation" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
            {current.content_kind === 'video' && !embed && <p className="mt-3 text-sm text-navy/60">O vídeo desta aula ainda não tem um endereço válido.</p>}
            {fileUrl && <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block font-bold text-electric">{current.content_kind === 'pdf' ? 'Abrir PDF' : 'Abrir link'}</a>}
            {(current.content_kind === 'text' || current.content) && (
              <div className="prose mt-4 max-w-none text-navy/80" dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(current.content) }} />
            )}
            <button type="button" className="mt-6 rounded-2xl bg-navy px-5 py-3 font-bold text-white" onClick={() => void toggle(current)}>
              {done.includes(current.id) ? 'Desmarcar conclusão' : 'Marcar como concluída'}
            </button>
          </article>
        )}
      </div>
      <Link to="/aluno" className="mt-6 inline-block font-bold text-electric">Voltar ao início</Link>
    </StudentShell>
  )
}
