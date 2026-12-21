import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Assessment = { id: string; title: string }
type Question = { id: string; prompt: string; options: string[] }
type Attempt = { id: string; assessment_id: string; score: number | null; submitted_at: string | null }

export function StudentQuizzes() {
  const [assessments, setAssessments] = useState<Assessment[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [paper, setPaper] = useState<{ assessment_id: string; title: string; questions: Question[] } | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState('')
  const [review, setReview] = useState<Array<{ question_id: string; correct_index: number; selected_index: number | null }>>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setLoaded(true)
      return
    }
    const client = supabase
    void (async () => {
      const { data } = await client.from('assessments').select('id, title').eq('published', true)
      const { data: history } = await client.from('assessment_attempts').select('id, assessment_id, score, submitted_at').order('created_at', { ascending: false })
      setAssessments((data ?? []) as Assessment[])
      setAttempts((history ?? []) as Attempt[])
      setLoaded(true)
    })()
  }, [])

  const openPaper = async (id: string) => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('assessment_paper', { p_assessment_id: id })
    if (error || !data) {
      setResult('Não foi possível abrir este simulado.')
      return
    }
    setPaper(data as { assessment_id: string; title: string; questions: Question[] })
    setAnswers({})
    setReview([])
    setResult('')
  }

  const submit = async () => {
    if (!supabase || !paper) return
    const { data, error } = await supabase.rpc('submit_assessment', { p_assessment_id: paper.assessment_id, p_answers: answers })
    if (error || !data) {
      setResult('Não foi possível enviar o simulado.')
      return
    }
    setResult(`Nota: ${data.score}. Acertos: ${data.correct} de ${data.total}.`)
    setReview(Array.isArray(data.review) ? data.review : [])
  }

  return (
    <StudentShell title="Simulados">
      {loaded && assessments.length === 0 && <p className="text-navy/70">Nenhum simulado publicado para os seus cursos.</p>}
      <ul className="grid gap-3">
        {assessments.map((item) => (
          <li key={item.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{item.title}</p>
            <button type="button" className="mt-2 font-bold text-electric" onClick={() => void openPaper(item.id)}>Responder</button>
          </li>
        ))}
      </ul>
      {attempts.length > 0 && (
        <div className="mt-6">
          <h2 className="font-extrabold text-navy">Tentativas</h2>
          <ul className="mt-2 space-y-1 text-sm text-navy/70">
            {attempts.map((attempt) => <li key={attempt.id}>Nota {attempt.score ?? '—'} · {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString('pt-BR') : 'em aberto'}</li>)}
          </ul>
        </div>
      )}
      {paper && (
        <div className="mt-6 rounded-3xl bg-white p-5 shadow-card">
          <h2 className="text-xl font-extrabold text-navy">{paper.title}</h2>
          {paper.questions.length === 0 && <p className="mt-3 text-sm text-navy/70">Este simulado ainda não tem questões cadastradas.</p>}
          {paper.questions.map((question) => (
            <fieldset key={question.id} className="mt-4">
              <legend className="font-semibold text-navy">{question.prompt}</legend>
              {(question.options ?? []).map((option, index) => (
                <label key={`${question.id}-${index}`} className="mt-2 flex gap-2 text-sm text-navy/80">
                  <input type="radio" name={question.id} checked={answers[question.id] === index} disabled={review.length > 0} onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: index }))} />
                  {option}
                </label>
              ))}
              {review.find((item) => item.question_id === question.id) && (
                <p className="mt-2 text-sm text-navy/70">
                  Resposta correta: {(question.options ?? [])[review.find((item) => item.question_id === question.id)?.correct_index ?? -1] ?? '—'}
                </p>
              )}
            </fieldset>
          ))}
          {paper.questions.length > 0 && review.length === 0 && <button type="button" className="mt-4 rounded-2xl bg-navy px-5 py-3 font-bold text-white" onClick={() => void submit()}>Enviar respostas</button>}
          {result && <p className="mt-3 font-bold text-navy">{result}</p>}
        </div>
      )}
    </StudentShell>
  )
}
