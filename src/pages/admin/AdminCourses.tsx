import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { safeHttpUrl } from '../../lib/safeContent'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Course = { id: string; slug: string; title: string; summary: string; stage: string; published: boolean; is_published: boolean; is_featured_presell: boolean; sort_order: number }
type Offer = { id: string; course_id: string; slug: string; title: string; price_cents: number; active: boolean; pix_enabled: boolean; card_enabled: boolean }
type Module = { id: string; course_id: string; title: string; sort_order: number; published: boolean }
type Lesson = { id: string; module_id: string; title: string; content: string; content_kind: string; content_url: string; sort_order: number; published: boolean }
type Assessment = { id: string; course_id: string; title: string; published: boolean }
type Question = { id: string; assessment_id: string; prompt: string; options: string[]; correct_index: number; sort_order: number }

export function AdminCourses() {
  const { profile } = useAuth()
  const admin = profile?.role === 'admin'
  const [courses, setCourses] = useState<Course[]>([])
  const [offers, setOffers] = useState<Offer[]>([])
  const [examUrls, setExamUrls] = useState<Record<string, string>>({})
  const [modules, setModules] = useState<Module[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [courseId, setCourseId] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const client = supabase
    const [{ data: courseRows }, { data: offerRows }, { data: moduleRows }, { data: lessonRows }, { data: assessmentRows }, { data: questionRows }] = await Promise.all([
      client.from('courses').select('id, slug, title, summary, stage, published, is_published, is_featured_presell, sort_order').order('sort_order'),
      client.from('offers').select('id, course_id, slug, title, price_cents, active, pix_enabled, card_enabled'),
      client.from('modules').select('id, course_id, title, sort_order, published').order('sort_order'),
      client.from('lessons').select('id, module_id, title, content, content_kind, content_url, sort_order, published').order('sort_order'),
      client.from('assessments').select('id, course_id, title, published'),
      client.from('assessment_questions').select('id, assessment_id, prompt, options, correct_index, sort_order').order('sort_order'),
    ])
    setCourses((courseRows ?? []) as Course[])
    setOffers((offerRows ?? []) as Offer[])
    setModules((moduleRows ?? []) as Module[])
    setLessons((lessonRows ?? []) as Lesson[])
    setAssessments((assessmentRows ?? []) as Assessment[])
    setQuestions((questionRows ?? []) as Question[])
    if (admin) {
      const { data } = await client.rpc('admin_offer_exam_urls')
      const next: Record<string, string> = {}
      for (const row of (data ?? []) as Array<{ id: string; default_exam_url: string }>) next[row.id] = row.default_exam_url
      setExamUrls(next)
    }
    if (!courseId && courseRows?.[0]) setCourseId(courseRows[0].id)
  }

  useEffect(() => { void load() }, [])

  const selected = courses.find((course) => course.id === courseId) ?? null

  const saveCourse = async (course: Course) => {
    if (!supabase) return
    const { error: saveError } = await supabase.from('courses').update({
      title: course.title,
      summary: course.summary,
      is_published: course.is_published,
      published: course.is_published,
      is_featured_presell: course.is_featured_presell,
      sort_order: course.sort_order,
    }).eq('id', course.id)
    if (saveError) setError(saveError.message)
    else await load()
  }

  const saveOffer = async (offer: Offer) => {
    if (!supabase || !admin) return
    const { error: saveError } = await supabase.from('offers').update({
      title: offer.title,
      price_cents: offer.price_cents,
      active: offer.active,
      pix_enabled: offer.pix_enabled,
      card_enabled: offer.card_enabled,
    }).eq('id', offer.id)
    if (saveError) setError(saveError.message)
    const url = examUrls[offer.id] ?? ''
    if (url && !safeHttpUrl(url)) {
      setError('O link da prova precisa ser http ou https.')
      return
    }
    await supabase.rpc('admin_set_offer_exam_url', { p_offer_id: offer.id, p_url: url })
    await load()
  }

  return (
    <AdminShell title="Cursos">
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {courses.length === 0 && <p className="text-navy/70">Nenhum curso cadastrado.</p>}
      <button type="button" className="mb-4 font-bold text-electric" onClick={() => void supabase?.from('courses').insert({ slug: `curso-${Date.now()}`, title: 'Novo curso', stage: 'fundamental', summary: '', published: false, is_published: false, sort_order: courses.length + 1 }).then(() => load())}>Novo curso</button>
      {admin && selected && (
        <button type="button" className="mb-4 ml-4 font-bold text-electric" onClick={() => void supabase?.from('offers').insert({ course_id: selected.id, slug: `oferta-${Date.now()}`, title: 'Nova oferta', price_cents: 0, active: false }).then(() => load())}>Nova oferta</button>
      )}
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {courses.map((course) => (
          <button key={course.id} type="button" className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold ${course.id === courseId ? 'bg-navy text-white' : 'bg-white text-navy'}`} onClick={() => setCourseId(course.id)}>{course.title}</button>
        ))}
      </div>
      {selected && (
        <div className="space-y-4">
          <section className="rounded-2xl bg-white p-4 shadow-card">
            <input className="w-full rounded-xl border border-navy/10 px-3 py-2" value={selected.title} onChange={(e) => setCourses((prev) => prev.map((course) => course.id === selected.id ? { ...course, title: e.target.value } : course))} />
            <textarea className="mt-2 w-full rounded-xl border border-navy/10 px-3 py-2" value={selected.summary} onChange={(e) => setCourses((prev) => prev.map((course) => course.id === selected.id ? { ...course, summary: e.target.value } : course))} />
            <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={selected.is_published} onChange={(e) => setCourses((prev) => prev.map((course) => course.id === selected.id ? { ...course, is_published: e.target.checked } : course))} /> Publicado</label>
            <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" checked={selected.is_featured_presell} onChange={(e) => setCourses((prev) => prev.map((course) => course.id === selected.id ? { ...course, is_featured_presell: e.target.checked } : course))} /> Destaque na presell</label>
            <label className="mt-2 block text-sm">Ordem <input type="number" className="ml-2 w-24 rounded-xl border border-navy/10 px-2 py-1" value={selected.sort_order} onChange={(e) => setCourses((prev) => prev.map((course) => course.id === selected.id ? { ...course, sort_order: Number(e.target.value) } : course))} /></label>
            <button type="button" className="mt-3 rounded-2xl bg-navy px-4 py-2 font-bold text-white" onClick={() => void saveCourse(selected)}>Salvar curso</button>
          </section>

          <section className="rounded-2xl bg-white p-4 shadow-card">
            <h2 className="font-extrabold text-navy">Ofertas</h2>
            {!admin && <p className="mt-2 text-sm text-navy/60">Atendente não altera preço nem oferta.</p>}
            {offers.filter((offer) => offer.course_id === selected.id).map((offer) => (
              <div key={offer.id} className="mt-3 border-t border-navy/5 pt-3">
                <p className="font-bold">{offer.title}</p>
                <label className="mt-2 block text-sm">Preço em centavos
                  <input type="number" disabled={!admin} className="ml-2 w-32 rounded-xl border border-navy/10 px-2 py-1" value={offer.price_cents} onChange={(e) => setOffers((prev) => prev.map((item) => item.id === offer.id ? { ...item, price_cents: Number(e.target.value) } : item))} />
                </label>
                {offer.price_cents <= 0 && <p className="mt-1 text-sm text-navy/70">Com preço zero ou negativo o checkout permanece bloqueado.</p>}
                <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" disabled={!admin} checked={offer.active} onChange={(e) => setOffers((prev) => prev.map((item) => item.id === offer.id ? { ...item, active: e.target.checked } : item))} /> Ativa</label>
                {admin && (
                  <>
                    <input className="mt-2 w-full rounded-xl border border-navy/10 px-3 py-2 text-sm" placeholder="Link padrão da prova" value={examUrls[offer.id] ?? ''} onChange={(e) => setExamUrls((prev) => ({ ...prev, [offer.id]: e.target.value }))} />
                    <button type="button" className="mt-2 font-bold text-electric" onClick={() => void saveOffer(offer)}>Salvar oferta</button>
                  </>
                )}
              </div>
            ))}
          </section>

          <section className="rounded-2xl bg-white p-4 shadow-card">
            <h2 className="font-extrabold text-navy">Módulos e aulas</h2>
            {modules.filter((module) => module.course_id === selected.id).map((module) => (
              <div key={module.id} className="mt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input className="rounded-xl border border-navy/10 px-2 py-1" value={module.title} onChange={(e) => setModules((prev) => prev.map((item) => item.id === module.id ? { ...item, title: e.target.value } : item))} />
                  <input type="number" className="w-20 rounded-xl border border-navy/10 px-2 py-1" value={module.sort_order} onChange={(e) => setModules((prev) => prev.map((item) => item.id === module.id ? { ...item, sort_order: Number(e.target.value) } : item))} />
                  <button type="button" className="text-sm font-bold text-electric" onClick={() => void supabase?.from('modules').update({ title: module.title, sort_order: module.sort_order, published: module.published }).eq('id', module.id).then(() => load())}>Salvar módulo</button>
                </div>
                {lessons.filter((lesson) => lesson.module_id === module.id).map((lesson) => (
                  <div key={lesson.id} className="mt-2 rounded-xl bg-mist p-3">
                    <input className="w-full rounded-xl border border-navy/10 px-2 py-1" value={lesson.title} onChange={(e) => setLessons((prev) => prev.map((item) => item.id === lesson.id ? { ...item, title: e.target.value } : item))} />
                    <select className="mt-2 rounded-xl border border-navy/10 px-2 py-1" value={lesson.content_kind} onChange={(e) => setLessons((prev) => prev.map((item) => item.id === lesson.id ? { ...item, content_kind: e.target.value } : item))}>
                      {['text', 'video', 'pdf', 'link'].map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                    </select>
                    <input type="number" className="ml-2 w-20 rounded-xl border border-navy/10 px-2 py-1" value={lesson.sort_order} onChange={(e) => setLessons((prev) => prev.map((item) => item.id === lesson.id ? { ...item, sort_order: Number(e.target.value) } : item))} />
                    <input className="mt-2 w-full rounded-xl border border-navy/10 px-2 py-1" placeholder="URL" value={lesson.content_url} onChange={(e) => setLessons((prev) => prev.map((item) => item.id === lesson.id ? { ...item, content_url: e.target.value } : item))} />
                    <textarea className="mt-2 w-full rounded-xl border border-navy/10 px-2 py-1" value={lesson.content} onChange={(e) => setLessons((prev) => prev.map((item) => item.id === lesson.id ? { ...item, content: e.target.value } : item))} />
                    <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => {
                      if (lesson.content_url && !safeHttpUrl(lesson.content_url)) {
                        setError('A URL da aula precisa ser http ou https.')
                        return
                      }
                      void supabase?.from('lessons').update({
                        title: lesson.title,
                        content: lesson.content,
                        content_kind: lesson.content_kind,
                        content_url: lesson.content_url,
                        sort_order: lesson.sort_order,
                        published: lesson.published,
                      }).eq('id', lesson.id).then(() => load())
                    }}>Salvar aula</button>
                  </div>
                ))}
                <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => void supabase?.from('lessons').insert({ module_id: module.id, title: 'Nova aula', content_kind: 'text', published: false, sort_order: lessons.filter((lesson) => lesson.module_id === module.id).length + 1 }).then(() => load())}>Nova aula</button>
              </div>
            ))}
            <button type="button" className="mt-3 font-bold text-electric" onClick={() => void supabase?.from('modules').insert({ course_id: selected.id, title: 'Novo módulo', published: false, sort_order: modules.filter((module) => module.course_id === selected.id).length + 1 }).then(() => load())}>Novo módulo</button>
          </section>

          <section className="rounded-2xl bg-white p-4 shadow-card">
            <h2 className="font-extrabold text-navy">Simulados</h2>
            {assessments.filter((item) => item.course_id === selected.id).map((assessment) => (
              <div key={assessment.id} className="mt-3">
                <p className="font-bold">{assessment.title}</p>
                {questions.filter((question) => question.assessment_id === assessment.id).map((question) => (
                  <p key={question.id} className="mt-1 text-sm text-navy/70">{question.prompt} · correta {question.correct_index}</p>
                ))}
                <QuestionForm assessmentId={assessment.id} onSaved={() => void load()} />
              </div>
            ))}
            <button type="button" className="mt-3 font-bold text-electric" onClick={() => void supabase?.from('assessments').insert({ course_id: selected.id, title: 'Novo simulado', published: false }).then(() => load())}>Novo simulado</button>
          </section>
        </div>
      )}
    </AdminShell>
  )
}

function QuestionForm({ assessmentId, onSaved }: { assessmentId: string; onSaved: () => void }) {
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState('Sim\nNão')
  const [correct, setCorrect] = useState(0)
  return (
    <div className="mt-2 rounded-xl bg-mist p-3">
      <input className="w-full rounded-xl border border-navy/10 px-2 py-1" placeholder="Pergunta" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <textarea className="mt-2 w-full rounded-xl border border-navy/10 px-2 py-1" value={options} onChange={(e) => setOptions(e.target.value)} />
      <label className="mt-2 block text-sm">Índice correto <input type="number" className="ml-2 w-16 rounded-xl border border-navy/10 px-2 py-1" value={correct} onChange={(e) => setCorrect(Number(e.target.value))} /></label>
      <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => {
        const list = options.split('\n').map((item) => item.trim()).filter(Boolean)
        if (!prompt.trim() || list.length < 2) return
        void supabase?.from('assessment_questions').insert({ assessment_id: assessmentId, prompt, options: list, correct_index: correct, sort_order: 0 }).then(() => { setPrompt(''); onSaved() })
      }}>Adicionar questão</button>
    </div>
  )
}
