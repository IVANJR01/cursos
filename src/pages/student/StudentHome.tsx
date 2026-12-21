import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { STATUS_LABEL, StudentShell } from './StudentShell'

type Row = {
  enrollment_id: string
  course_title: string
  course_slug: string
  display_status: string
  progress_percent: number
  paid: boolean
  docs_missing: boolean
  docs_approved: boolean
}

function nextStep(row: Row) {
  if (row.display_status === 'awaiting_payment') return { text: 'Concluir o pagamento', to: `/matricula/${row.course_slug}` }
  if (row.display_status === 'docs_pending') return { text: 'Enviar documentos', to: '/aluno/documentos' }
  if (row.display_status === 'docs_review') return { text: 'Acompanhar a análise dos documentos', to: '/aluno/documentos' }
  if (row.display_status === 'exam_ready') return { text: 'Ver a liberação da prova', to: '/aluno/prova' }
  if (row.display_status === 'completed') return { text: 'Ver o certificado', to: '/aluno/certificado' }
  if (row.display_status === 'cancelled') return { text: 'Falar com o suporte', to: '/aluno/suporte' }
  return { text: 'Continuar as aulas', to: `/aluno/cursos/${row.enrollment_id}` }
}

export function StudentHome() {
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setError('A área do aluno aparece quando o projeto novo estiver configurado.')
      return
    }
    void supabase.rpc('student_dashboard').then(({ data, error: rpcError }) => {
      if (rpcError) setError('Não foi possível carregar suas matrículas.')
      else setRows((data as Row[]) ?? [])
    })
  }, [])

  const featured = rows[0] ? nextStep(rows[0]) : null

  return (
    <StudentShell title="Início">
      {error && <p className="text-sm text-navy/70">{error}</p>}
      {!error && rows.length === 0 && (
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <p className="text-navy/70">Você ainda não tem matrícula. Veja os cursos publicados e peça orientação.</p>
          <Link to="/cursos" className="mt-4 inline-flex rounded-2xl bg-navy px-5 py-3 font-bold text-white">Ver cursos</Link>
        </div>
      )}
      {featured && rows[0] && (
        <div className="mb-4 rounded-3xl bg-navy p-5 text-white">
          <p className="text-sm text-sun">Próximo passo</p>
          <p className="mt-1 text-xl font-extrabold">{featured.text}</p>
          <Link to={featured.to} className="mt-3 inline-block font-bold text-sun">Continuar</Link>
        </div>
      )}
      <ul className="grid gap-4">
        {rows.map((row) => (
          <li key={row.enrollment_id} className="rounded-3xl bg-white p-5 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wider text-electric">{STATUS_LABEL[row.display_status] ?? row.display_status}</p>
            <h2 className="mt-1 text-xl font-extrabold text-navy">{row.course_title}</h2>
            <p className="mt-2 text-sm text-navy/70">Progresso: {row.progress_percent}%</p>
            <p className="text-sm text-navy/70">{row.paid ? 'Pagamento confirmado' : 'Pendência: pagamento'}</p>
            <p className="text-sm text-navy/70">
              {row.docs_approved ? 'Documentos aprovados' : row.docs_missing ? 'Pendência: enviar documentos obrigatórios' : 'Documentos em análise ou recusados'}
            </p>
            {row.display_status !== 'awaiting_payment' && row.display_status !== 'cancelled' && (
              <Link to={`/aluno/cursos/${row.enrollment_id}`} className="mt-3 inline-block font-bold text-electric">Abrir aulas</Link>
            )}
          </li>
        ))}
      </ul>
    </StudentShell>
  )
}
