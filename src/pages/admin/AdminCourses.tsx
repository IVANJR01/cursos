import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { centsToReais, reaisToCents } from '../../lib/adminPanel'
import { safeHttpUrl } from '../../lib/safeContent'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Card, Chips, Notice, outline, Pill, solid } from './ui'

type Course = { id: string; slug: string; title: string; summary: string; stage: string; published: boolean; is_published: boolean; is_featured_presell: boolean; sort_order: number }
type Offer = { id: string; course_id: string; slug: string; title: string; price_cents: number; active: boolean }
type Module = { id: string; course_id: string; title: string; sort_order: number; published: boolean }
type Lesson = { id: string; module_id: string; title: string; content: string; content_kind: string; content_url: string; sort_order: number; published: boolean }
type Assessment = { id: string; course_id: string; title: string; published: boolean }
type Question = { id: string; assessment_id: string; prompt: string; options: string[]; correct_index: number; sort_order: number }
type Tab = 'venda' | 'aulas' | 'simulados'

const KINDS: Record<string, string> = { text: 'Texto', video: 'Vídeo', pdf: 'PDF', link: 'Link' }
const check = 'flex min-h-[44px] items-center gap-2 text-sm font-semibold text-navy'

export function AdminCourses() {
  const { profile } = useAuth()
  const admin = profile?.role === 'admin'
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [examUrls, setExamUrls] = useState<Record<string, string>>({})
  const [modules, setModules] = useState<Module[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [courseId, setCourseId] = useState('')
  const [tab, setTab] = useState<Tab>('venda')
  const [showDrafts, setShowDrafts] = useState(false)
  const [newCourse, setNewCourse] = useState<{ title: string; stage: string } | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    if (!supabase) return
    const client = supabase
    const [courseRows, offerRows, moduleRows, lessonRows, assessmentRows, questionRows, urls] = await Promise.all([
      client.from('courses').select('id, slug, title, summary, stage, published, is_published, is_featured_presell, sort_order').order('sort_order'),
      client.from('offers').select('id, course_id, slug, title, price_cents, active'),
      client.from('modules').select('id, course_id, title, sort_order, published').order('sort_order'),
      client.from('lessons').select('id, module_id, title, content, content_kind, content_url, sort_order, published').order('sort_order'),
      client.from('assessments').select('id, course_id, title, published'),
      client.from('assessment_questions').select('id, assessment_id, prompt, options, correct_index, sort_order').order('sort_order'),
      admin ? client.rpc('admin_offer_exam_urls') : Promise.resolve({ data: [], error: null }),
    ])
    // Sem os links atuais, salvar o preço apagaria o link da prova.
    if (courseRows.error || offerRows.error || moduleRows.error || lessonRows.error || assessmentRows.error || questionRows.error || urls.error) {
      setError('Não consegui carregar os cursos. Atualize a página.')
      return
    }
    const list = (courseRows.data ?? []) as Course[]
    setOffers((offerRows.data ?? []) as Offer[])
    setModules((moduleRows.data ?? []) as Module[])
    setLessons((lessonRows.data ?? []) as Lesson[])
    setAssessments((assessmentRows.data ?? []) as Assessment[])
    setQuestions((questionRows.data ?? []) as Question[])
    setExamUrls(Object.fromEntries(((urls.data ?? []) as Array<{ id: string; default_exam_url: string }>).map((row) => [row.id, row.default_exam_url])))
    setCourses(list)
    setCourseId((current) => current || (list.find((course) => course.is_published) ?? list[0])?.id || '')
  }

  useEffect(() => { if (profile) void load() }, [profile])

  /** Toda gravação passa por aqui: mostra o erro ou a confirmação e recarrega. */
  const run = async (request: PromiseLike<{ error: { message: string } | null }> | undefined, done: string) => {
    if (!request) return false
    const { error: requestError } = await request
    setError(requestError?.message ?? '')
    setMessage(requestError ? '' : done)
    if (!requestError) await load()
    return !requestError
  }

  const selected = courses?.find((course) => course.id === courseId) ?? null
  const drafts = (courses ?? []).filter((course) => !course.is_published)
  const visible = (courses ?? []).filter((course) => course.is_published || showDrafts || course.id === courseId)
  const editCourse = (patch: Partial<Course>) => setCourses((prev) => (prev ?? []).map((course) => course.id === courseId ? { ...course, ...patch } : course))

  const saveCourse = (course: Course) => run(supabase?.from('courses').update({
    title: course.title,
    summary: course.summary,
    is_published: course.is_published,
    published: course.is_published,
    is_featured_presell: course.is_featured_presell,
    sort_order: course.sort_order,
  }).eq('id', course.id), 'Curso salvo.')

  const createCourse = async () => {
    if (!supabase || !newCourse?.title.trim()) return
    const { data, error: insertError } = await supabase.from('courses').insert({ slug: `curso-${Date.now()}`, title: newCourse.title.trim(), stage: newCourse.stage, summary: '', published: false, is_published: false, sort_order: (courses?.length ?? 0) + 1 }).select('id').single()
    if (insertError) {
      setError(insertError.message)
      return
    }
    setNewCourse(null)
    setCourseId(data.id)
    setTab('venda')
    setError('')
    setMessage('Curso criado. Ele fica escondido até você marcar "Mostrar no site".')
    await load()
  }

  const saveOffer = async (offer: Offer, url: string) => {
    if (!supabase || !admin) return
    if (url.trim() && !safeHttpUrl(url.trim())) {
      setMessage('')
      setError('O link da prova precisa começar com https://')
      return
    }
    const exam = await supabase.rpc('admin_set_offer_exam_url', { p_offer_id: offer.id, p_url: url.trim() })
    if (exam.error) {
      setMessage('')
      setError(exam.error.message)
      return
    }
    await run(supabase.from('offers').update({ title: offer.title, price_cents: offer.price_cents, active: offer.active }).eq('id', offer.id), 'Preço salvo.')
  }

  const courseOffers = offers.filter((offer) => offer.course_id === courseId)
  const courseModules = modules.filter((module) => module.course_id === courseId)
  const courseAssessments = assessments.filter((item) => item.course_id === courseId)

  return (
    <AdminShell title="Cursos e preço">
      <Notice error={error} message={message} />
      {!courses && !error && <div className="skeleton h-28" />}
      {courses && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {visible.map((course) => (
            <button key={course.id} type="button" aria-pressed={course.id === courseId} className={course.id === courseId ? solid : `${outline} border-transparent shadow-card`} onClick={() => { setCourseId(course.id); setMessage('') }}>{course.title}{course.is_published ? '' : ' (escondido)'}</button>
          ))}
          {drafts.length > 0 && !showDrafts && <button type="button" className={outline} onClick={() => setShowDrafts(true)}>Ver escondidos ({drafts.length})</button>}
          {!newCourse && <button type="button" className="min-h-[44px] px-3 text-sm font-bold text-electric" onClick={() => setNewCourse({ title: '', stage: 'medio' })}>+ Novo curso</button>}
        </div>
      )}
      {newCourse && (
        <form className="mb-5 grid gap-3 rounded-2xl bg-white p-4 shadow-card" onSubmit={(event) => { event.preventDefault(); void createCourse() }}>
          <label className="text-sm font-semibold text-navy">Nome do curso
            <input autoFocus required className="field" value={newCourse.title} onChange={(event) => setNewCourse({ ...newCourse, title: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">Etapa
            <select className="field" value={newCourse.stage} onChange={(event) => setNewCourse({ ...newCourse, stage: event.target.value })}>
              <option value="fundamental">Ensino Fundamental</option>
              <option value="medio">Ensino Médio</option>
            </select>
          </label>
          <div className="flex gap-2"><button type="submit" className={solid}>Criar curso</button><button type="button" className={outline} onClick={() => setNewCourse(null)}>Cancelar</button></div>
        </form>
      )}

      {selected && (
        <div className="grid gap-5">
          <Chips label="Parte do curso" value={tab} onChange={(id) => { setTab(id as Tab); setMessage('') }} options={[
            { id: 'venda', label: 'Página e preço' },
            { id: 'aulas', label: 'Aulas', total: courseModules.reduce((sum, module) => sum + lessons.filter((lesson) => lesson.module_id === module.id).length, 0) },
            { id: 'simulados', label: 'Simulados', total: courseAssessments.length },
          ]} />

          {tab === 'venda' && (
            <>
              <Card title="Preço">
                {!admin && <p className="mt-2 text-sm text-navy/75">Só o administrador muda o preço.</p>}
                {courseOffers.length === 0 && (
                  <div className="mt-2">
                    <p className="text-navy/75">Este curso ainda não tem preço.</p>
                    {admin && <button type="button" className={`${solid} mt-3`} onClick={() => void run(supabase?.from('offers').insert({ course_id: selected.id, slug: `oferta-${Date.now()}`, title: selected.title, price_cents: 0, active: false }), 'Agora digite o preço e salve.')}>Definir preço</button>}
                  </div>
                )}
                {courseOffers.map((offer) => (
                  <OfferForm key={`${offer.id}-${offer.price_cents}-${offer.active}-${examUrls[offer.id] ?? ''}`} offer={offer} examUrl={examUrls[offer.id] ?? ''} admin={admin} named={courseOffers.length > 1} onSave={saveOffer} />
                ))}
              </Card>
              <Card title="Página do curso">
                <div className="mt-3 grid gap-3">
                  <label className="text-sm font-semibold text-navy">Nome<input className="field" value={selected.title} onChange={(event) => editCourse({ title: event.target.value })} /></label>
                  <label className="text-sm font-semibold text-navy">Descrição curta<textarea rows={3} className="field" value={selected.summary} onChange={(event) => editCourse({ summary: event.target.value })} /></label>
                  <label className={check}><input type="checkbox" className="h-5 w-5" checked={selected.is_published} onChange={(event) => editCourse({ is_published: event.target.checked })} /> Mostrar no site</label>
                  <label className={check}><input type="checkbox" className="h-5 w-5" checked={selected.is_featured_presell} onChange={(event) => editCourse({ is_featured_presell: event.target.checked })} /> Destacar na página inicial</label>
                  <button type="button" className={`${solid} justify-self-start`} onClick={() => void saveCourse(selected)}>Salvar curso</button>
                </div>
              </Card>
            </>
          )}

          {tab === 'aulas' && (
            <>
              <p className="text-navy/75">O aluno só vê a aula quando o módulo e a aula estão marcados como visíveis.</p>
              {courseModules.map((module) => {
                const items = lessons.filter((lesson) => lesson.module_id === module.id)
                const edit = (patch: Partial<Module>) => setModules((prev) => prev.map((item) => item.id === module.id ? { ...item, ...patch } : item))
                return (
                  <Card key={module.id}>
                    <label className="text-sm font-semibold text-navy">Módulo<input className="field" value={module.title} onChange={(event) => edit({ title: event.target.value })} /></label>
                    <div className="mt-2 flex flex-wrap items-center gap-4">
                      <label className={check}><input type="checkbox" className="h-5 w-5" checked={module.published} onChange={(event) => edit({ published: event.target.checked })} /> Visível para o aluno</label>
                      <button type="button" className={solid} onClick={() => void run(supabase?.from('modules').update({ title: module.title, sort_order: module.sort_order, published: module.published }).eq('id', module.id), 'Módulo salvo.')}>Salvar módulo</button>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {items.map((lesson) => (
                        <LessonForm key={lesson.id} lesson={lesson} onSave={(next) => {
                          if (next.content_url && !safeHttpUrl(next.content_url)) {
                            setMessage('')
                            setError('O link da aula precisa começar com https://')
                            return
                          }
                          void run(supabase?.from('lessons').update({ title: next.title, content: next.content, content_kind: next.content_kind, content_url: next.content_url, sort_order: next.sort_order, published: next.published }).eq('id', next.id), 'Aula salva.')
                        }} />
                      ))}
                    </div>
                    <button type="button" className={`${outline} mt-3`} onClick={() => void run(supabase?.from('lessons').insert({ module_id: module.id, title: 'Nova aula', content_kind: 'text', published: false, sort_order: items.length + 1 }), 'Aula criada. Toque nela para preencher.')}>+ Nova aula</button>
                  </Card>
                )
              })}
              <button type="button" className={`${solid} justify-self-start`} onClick={() => void run(supabase?.from('modules').insert({ course_id: selected.id, title: `Módulo ${courseModules.length + 1}`, published: false, sort_order: courseModules.length + 1 }), 'Módulo criado.')}>+ Novo módulo</button>
            </>
          )}

          {tab === 'simulados' && (
            <>
              <p className="text-navy/75">Simulado é treino. A prova que vale é a da instituição.</p>
              {courseAssessments.map((assessment) => {
                const items = questions.filter((question) => question.assessment_id === assessment.id)
                const edit = (patch: Partial<Assessment>) => setAssessments((prev) => prev.map((item) => item.id === assessment.id ? { ...item, ...patch } : item))
                return (
                  <Card key={assessment.id}>
                    <label className="text-sm font-semibold text-navy">Simulado<input className="field" value={assessment.title} onChange={(event) => edit({ title: event.target.value })} /></label>
                    <div className="mt-2 flex flex-wrap items-center gap-4">
                      <label className={check}><input type="checkbox" className="h-5 w-5" disabled={items.length === 0} checked={assessment.published} onChange={(event) => edit({ published: event.target.checked })} /> Visível para o aluno</label>
                      <button type="button" className={solid} onClick={() => void run(supabase?.from('assessments').update({ title: assessment.title, published: assessment.published }).eq('id', assessment.id), 'Simulado salvo.')}>Salvar simulado</button>
                    </div>
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-navy/80">
                      {items.map((question) => <li key={question.id}>{question.prompt} <strong className="text-navy">Resposta: {question.options[question.correct_index] ?? 'não definida'}</strong></li>)}
                    </ol>
                    <QuestionForm key={items.length} onSave={(question) => run(supabase?.from('assessment_questions').insert({ assessment_id: assessment.id, ...question, sort_order: items.length + 1 }), 'Pergunta adicionada.')} />
                  </Card>
                )
              })}
              <button type="button" className={`${solid} justify-self-start`} onClick={() => void run(supabase?.from('assessments').insert({ course_id: selected.id, title: `Simulado ${courseAssessments.length + 1}`, published: false }), 'Simulado criado. Adicione as perguntas.')}>+ Novo simulado</button>
            </>
          )}
        </div>
      )}
    </AdminShell>
  )
}

function OfferForm({ offer, examUrl, admin, named, onSave }: { offer: Offer; examUrl: string; admin: boolean; named: boolean; onSave: (offer: Offer, url: string) => Promise<void> }) {
  const [price, setPrice] = useState(offer.price_cents > 0 ? centsToReais(offer.price_cents) : '')
  const [active, setActive] = useState(offer.active)
  const [url, setUrl] = useState(examUrl)
  const cents = price.trim() ? reaisToCents(price) : 0
  return (
    <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); if (cents !== null) void onSave({ ...offer, price_cents: cents, active }, url) }}>
      {named && <p className="font-bold text-navy">{offer.title}</p>}
      <label className="text-sm font-semibold text-navy">Preço em reais
        <input inputMode="decimal" disabled={!admin} className="field" placeholder="Ex.: 297,00" value={price} onChange={(event) => setPrice(event.target.value)} aria-invalid={cents === null} />
      </label>
      {cents === null && <p role="alert" className="text-sm font-semibold text-red-700">Digite assim: 297 ou 1.297,50</p>}
      <label className={check}><input type="checkbox" className="h-5 w-5" disabled={!admin} checked={active} onChange={(event) => setActive(event.target.checked)} /> Aberto para matrícula</label>
      {active && cents === 0 && <p className="text-sm text-navy/75">Sem preço, a matrícula continua fechada no site.</p>}
      {admin && (
        <>
          <label className="text-sm font-semibold text-navy">Link da prova
            <input type="url" inputMode="url" className="field" placeholder="https://" value={url} onChange={(event) => setUrl(event.target.value)} />
            <span className="mt-1 block text-xs font-normal text-navy/70">O aluno só vê depois da matrícula ativa e dos documentos aprovados.</span>
          </label>
          <button type="submit" disabled={cents === null} className={`${solid} justify-self-start`}>Salvar preço</button>
        </>
      )}
    </form>
  )
}

function LessonForm({ lesson, onSave }: { lesson: Lesson; onSave: (lesson: Lesson) => void }) {
  const [draft, setDraft] = useState(lesson)
  const edit = (patch: Partial<Lesson>) => setDraft((prev) => ({ ...prev, ...patch }))
  return (
    <details className="rounded-xl bg-mist p-3">
      <summary className="min-h-[36px] cursor-pointer py-1.5 font-semibold text-navy">{lesson.title} <Pill tone={lesson.published ? 'good' : 'idle'}>{lesson.published ? 'Visível' : 'Escondida'}</Pill></summary>
      <div className="mt-2 grid gap-3">
        <label className="text-sm font-semibold text-navy">Título<input className="field" value={draft.title} onChange={(event) => edit({ title: event.target.value })} /></label>
        <label className="text-sm font-semibold text-navy">Tipo
          <select className="field" value={draft.content_kind} onChange={(event) => edit({ content_kind: event.target.value })}>
            {Object.entries(KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {(draft.content_kind !== 'text' || draft.content_url) && <label className="text-sm font-semibold text-navy">Link<input type="url" inputMode="url" className="field" placeholder="https://" value={draft.content_url} onChange={(event) => edit({ content_url: event.target.value })} /></label>}
        <label className="text-sm font-semibold text-navy">Texto da aula<textarea rows={4} className="field" value={draft.content} onChange={(event) => edit({ content: event.target.value })} /></label>
        <label className={check}><input type="checkbox" className="h-5 w-5" checked={draft.published} onChange={(event) => edit({ published: event.target.checked })} /> Visível para o aluno</label>
        <button type="button" className={`${solid} justify-self-start`} onClick={() => onSave(draft)}>Salvar aula</button>
      </div>
    </details>
  )
}

function QuestionForm({ onSave }: { onSave: (question: { prompt: string; options: string[]; correct_index: number }) => Promise<boolean> }) {
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState(['', '', '', ''])
  const [correct, setCorrect] = useState(0)
  const filled = options.map((text, index) => ({ text: text.trim(), index })).filter((item) => item.text)
  const answer = filled.findIndex((item) => item.index === correct)
  const ready = Boolean(prompt.trim()) && filled.length >= 2 && answer >= 0
  return (
    <details className="mt-3 rounded-xl bg-mist p-3">
      <summary className="min-h-[36px] cursor-pointer py-1.5 font-semibold text-electric">+ Adicionar pergunta</summary>
      <form className="mt-2 grid gap-3" onSubmit={(event) => { event.preventDefault(); if (ready) void onSave({ prompt: prompt.trim(), options: filled.map((item) => item.text), correct_index: answer }) }}>
        <label className="text-sm font-semibold text-navy">Pergunta<textarea rows={2} className="field" value={prompt} onChange={(event) => setPrompt(event.target.value)} /></label>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-semibold text-navy">Respostas. Marque a bolinha da certa.</legend>
          {options.map((text, index) => (
            <div key={index} className="flex items-center gap-3">
              <input type="radio" name="certa" className="h-5 w-5 shrink-0" checked={correct === index} onChange={() => setCorrect(index)} aria-label={`Resposta ${index + 1} é a certa`} />
              <input className="field !mt-0" aria-label={`Resposta ${index + 1}`} placeholder={`Resposta ${index + 1}`} value={text} onChange={(event) => setOptions((prev) => prev.map((item, i) => i === index ? event.target.value : item))} />
            </div>
          ))}
        </fieldset>
        <button type="submit" disabled={!ready} className={`${solid} justify-self-start`}>Adicionar pergunta</button>
      </form>
    </details>
  )
}
