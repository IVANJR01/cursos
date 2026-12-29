import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { certificateOptions, documentKindLabel, documentStatusLabel, ENROLLMENT_STATUSES, enrollmentStatusLabel, REQUIRED_DOCUMENTS } from '../../lib/adminPanel'
import { attachCertificate, removeCertificate } from '../../lib/certificateFile'
import { openPrivateFile } from '../../lib/privateFile'
import { certificateStatusLabel } from '../../lib/statusLabels'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Chips, Dialog, Notice, outline, Pill, solid } from './ui'

type Enrollment = {
  id: string
  status: string
  exam_url_override: string
  certificate_status: string
  certificate_code: string
  certificate_url: string
  course_title: string
  student_name: string
  student_email: string | null
  progress_percent: number
  paid: boolean
  docs_approved: boolean
  exam_ready: boolean
}
type Doc = { id: string; kind: string; status: string; rejection_reason: string; storage_path: string; profile_id: string }
type Person = { id: string; full_name: string; email: string | null }

const FILTERS = [
  { id: '', label: 'Todos' },
  { id: 'documentos', label: 'Documentos para analisar' },
  { id: 'prova', label: 'Prova liberada' },
  { id: 'concluida', label: 'Concluídos' },
]

export function AdminEnrollments() {
  const [params, setParams] = useSearchParams()
  const filter = params.get('filtro') ?? ''
  const [rows, setRows] = useState<Enrollment[] | null>(null)
  const [owner, setOwner] = useState<Record<string, string>>({})
  const [docs, setDocs] = useState<Doc[]>([])
  const [certificates, setCertificates] = useState<Record<string, string>>({})
  const [people, setPeople] = useState<Person[]>([])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Enrollment | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    if (!supabase) return
    const [list, links, files, issued] = await Promise.all([
      supabase.rpc('admin_list_enrollments'),
      supabase.from('enrollments').select('id, profile_id'),
      supabase.from('student_documents').select('id, kind, status, rejection_reason, storage_path, profile_id').order('updated_at', { ascending: false }),
      supabase.from('certificate_files').select('enrollment_id, storage_path'),
    ])
    if (list.error || links.error || files.error) {
      setError('Não consegui carregar os alunos. Atualize a página.')
      return
    }
    const nextDocs = (files.data ?? []) as Doc[]
    const nextOwner = Object.fromEntries((links.data ?? []).map((row) => [row.id, row.profile_id])) as Record<string, string>
    const enrolled = new Set(Object.values(nextOwner))
    const loose = [...new Set(nextDocs.map((doc) => doc.profile_id))].filter((id) => !enrolled.has(id))
    const found = loose.length ? await supabase.from('profiles').select('id, full_name, email').in('id', loose) : { data: [] }
    setRows((list.data ?? []) as Enrollment[])
    setOwner(nextOwner)
    setDocs(nextDocs)
    setCertificates(Object.fromEntries((issued.data ?? []).map((row) => [row.enrollment_id, row.storage_path])))
    setPeople((found.data ?? []) as Person[])
  }

  useEffect(() => { void load() }, [])

  const docsOf = (enrollment: Enrollment) => docs.filter((doc) => doc.profile_id === owner[enrollment.id])
  const waiting = (list: Doc[]) => list.filter((doc) => doc.status === 'pending').length

  const shown = useMemo(() => (rows ?? []).filter((row) => {
    if (query && !`${row.student_name} ${row.student_email ?? ''} ${row.course_title}`.toLowerCase().includes(query.trim().toLowerCase())) return false
    if (filter === 'documentos') return docs.some((doc) => doc.profile_id === owner[row.id] && doc.status === 'pending')
    if (filter === 'prova') return row.exam_ready
    if (filter === 'concluida') return row.status === 'concluida'
    return true
  }), [rows, query, filter, docs, owner])

  // Quem mandou documento antes de se matricular não pode sumir da tela.
  const withoutEnrollment = filter === '' || filter === 'documentos'
    ? people.filter((person) => filter === '' || waiting(docs.filter((doc) => doc.profile_id === person.id)) > 0)
    : []

  const save = async () => {
    if (!supabase || !open) return
    const { error: rpcError } = await supabase.rpc('admin_update_enrollment', {
      p_enrollment_id: open.id,
      p_status: open.status,
      p_exam_url_override: open.exam_url_override,
      p_certificate_status: open.certificate_status || 'not_started',
      p_certificate_code: open.certificate_code,
      p_certificate_url: open.certificate_url,
    })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    setError('')
    setMessage('Ficha do aluno salva.')
    setOpen(null)
    await load()
  }

  const start = (row: Enrollment) => {
    setError('')
    setMessage('')
    setOpen(row)
  }

  return (
    <AdminShell title="Alunos">
      <p className="mb-4 max-w-2xl text-navy/75">Toque em um aluno para analisar documentos, liberar a prova e registrar o certificado.</p>
      {!open && <Notice error={error} message={message} />}
      {(rows?.length || people.length || filter) ? (
        <div className="mb-4 grid gap-3">
          <input type="search" aria-label="Buscar aluno" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome, e-mail ou curso" className="field !mt-0" />
          <Chips label="Mostrar" value={filter} onChange={(id) => setParams(id ? { filtro: id } : {}, { replace: true })} options={FILTERS} />
        </div>
      ) : null}
      {!rows && !error && <div className="skeleton h-28" />}
      {rows && shown.length === 0 && withoutEnrollment.length === 0 && (
        <p className="rounded-2xl bg-white p-5 text-navy/75 shadow-card">{rows.length === 0 && !filter ? 'Nenhum aluno matriculado ainda. A matrícula aparece aqui assim que a pessoa escolher o curso no site.' : 'Nenhum aluno com esse filtro.'}</p>
      )}
      <ul className="grid gap-3">
        {shown.map((row) => {
          const files = docsOf(row)
          const pending = waiting(files)
          return (
            <li key={row.id}>
              <button type="button" onClick={() => start(row)} className="w-full rounded-2xl bg-white p-4 text-left shadow-card hover:ring-2 hover:ring-electric/40">
                <span className="flex flex-wrap items-start justify-between gap-2">
                  <span><strong className="block text-navy">{row.student_name || row.student_email || 'Aluno sem nome'}</strong><span className="text-sm text-navy/75">{row.course_title}</span></span>
                  <span className="text-sm font-bold text-electric">Abrir ficha</span>
                </span>
                <span className="mt-3 flex flex-wrap gap-2">
                  <Pill tone="idle">{enrollmentStatusLabel(row.status)}</Pill>
                  <Pill tone={row.paid ? 'good' : 'idle'}>{row.paid ? 'Pagamento confirmado' : 'Sem pagamento confirmado'}</Pill>
                  <Pill tone={row.docs_approved ? 'good' : pending ? 'wait' : 'idle'}>{row.docs_approved ? 'Documentos aprovados' : pending ? `${pending} para analisar` : 'Faltam documentos'}</Pill>
                  {row.exam_ready && <Pill tone="good">Prova liberada</Pill>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {withoutEnrollment.length > 0 && (
        <section className="mt-6">
          <h2 className="!text-lg font-extrabold text-navy">Mandaram documento, mas ainda não têm matrícula</h2>
          <div className="mt-3 grid gap-3">
            {withoutEnrollment.map((person) => (
              <div key={person.id} className="rounded-2xl bg-white p-4 shadow-card">
                <p className="font-bold text-navy">{person.full_name || person.email}</p>
                <Documents docs={docs.filter((doc) => doc.profile_id === person.id)} onChange={load} />
              </div>
            ))}
          </div>
        </section>
      )}

      {open && (
        <Dialog title={open.student_name || open.student_email || 'Aluno'} onClose={() => setOpen(null)}>
          <p className="text-sm text-navy/75">{open.course_title}{open.student_email ? ` · ${open.student_email}` : ''}</p>

          <Section title="Financeiro">
            <p className="text-navy/80">{open.paid ? 'Pagamento confirmado.' : 'Nenhum pagamento confirmado.'} <Link to="/admin/financeiro" className="font-bold text-electric">Ver pagamentos</Link></p>
          </Section>

          <Section title="Documentos">
            <Documents docs={docsOf(open)} required onChange={load} />
          </Section>

          <Section title="Estudo e prova">
            <p className="text-sm text-navy/75">Progresso nas aulas: {open.progress_percent ?? 0}%</p>
            <label className="mt-3 block text-sm font-semibold text-navy">Situação da matrícula
              <select className="field" value={open.status} onChange={(event) => setOpen({ ...open, status: event.target.value })}>
                {ENROLLMENT_STATUSES.map((item) => <option key={item} value={item}>{enrollmentStatusLabel(item)}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm font-semibold text-navy">Link da prova só deste aluno
              <input type="url" inputMode="url" className="field" placeholder="Em branco, usa o link do curso" value={open.exam_url_override} onChange={(event) => setOpen({ ...open, exam_url_override: event.target.value })} />
            </label>
          </Section>

          <Section title="Certificado">
            <p className="text-sm text-navy/75">A instituição emite e manda para você. Anexe aqui e o aluno abre na área dele.</p>
            <CertificateFile
              key={open.id}
              enrollmentId={open.id}
              profileId={owner[open.id] ?? ''}
              studentName={open.student_name || open.student_email || 'este aluno'}
              path={certificates[open.id] ?? ''}
              onChange={async (status) => {
                setOpen((prev) => prev && { ...prev, certificate_status: status })
                await load()
              }}
            />
            <label className="mt-3 block text-sm font-semibold text-navy">Situação
              <select className="field" value={open.certificate_status === 'not_started' ? '' : open.certificate_status} onChange={(event) => setOpen({ ...open, certificate_status: event.target.value })}>
                {certificateOptions(open.certificate_status).map((item) => <option key={item} value={item}>{certificateStatusLabel(item)}</option>)}
              </select>
            </label>
            {open.certificate_status && open.certificate_status !== 'not_started' && (
              <>
                <label className="mt-3 block text-sm font-semibold text-navy">Número de registro
                  <input className="field" value={open.certificate_code} onChange={(event) => setOpen({ ...open, certificate_code: event.target.value })} />
                </label>
                {/* Links gravados antes do anexo continuam editáveis. */}
                {open.certificate_url && (
                  <label className="mt-3 block text-sm font-semibold text-navy">Link do certificado
                    <input type="url" inputMode="url" className="field" value={open.certificate_url} onChange={(event) => setOpen({ ...open, certificate_url: event.target.value })} />
                  </label>
                )}
              </>
            )}
          </Section>

          <div className="mt-5"><Notice error={error} /></div>
          <button type="button" className="btn-dark w-full" onClick={() => void save()}>Salvar ficha</button>
        </Dialog>
      )}
    </AdminShell>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 border-t border-navy/10 pt-4">
      <h3 className="mb-1 font-extrabold text-navy">{title}</h3>
      {children}
    </section>
  )
}

function Documents({ docs, required = false, onChange }: { docs: Doc[]; required?: boolean; onChange: () => Promise<void> }) {
  const [refusing, setRefusing] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const missing = required ? REQUIRED_DOCUMENTS.filter((kind) => !docs.some((doc) => doc.kind === kind)) : []

  const review = async (id: string, approve: boolean) => {
    if (!supabase) return
    const { error: rpcError } = await supabase.rpc('review_student_document', { p_document_id: id, p_approve: approve, p_reason: approve ? '' : reason })
    setError(rpcError?.message ?? '')
    if (rpcError) return
    setRefusing('')
    setReason('')
    await onChange()
  }

  const view = async (path: string) => {
    setError(await openPrivateFile('student-documents', path) ? '' : 'Não consegui abrir o arquivo. Tente de novo.')
  }

  return (
    <div>
      <ul className="divide-y divide-navy/10">
        {docs.map((doc) => (
          <li key={doc.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-navy">{documentKindLabel(doc.kind)}</p>
              <Pill tone={doc.status === 'approved' ? 'good' : doc.status === 'rejected' ? 'bad' : 'wait'}>{documentStatusLabel(doc.status)}</Pill>
            </div>
            {doc.status === 'rejected' && doc.rejection_reason && <p className="mt-1 text-sm text-navy/75">Motivo: {doc.rejection_reason}</p>}
            {refusing === doc.id ? (
              <div className="mt-2">
                <label className="block text-sm font-semibold text-navy">O que o aluno precisa corrigir?
                  <input autoFocus className="field" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex.: foto cortada, envie o RG inteiro" />
                </label>
                <div className="mt-2 flex gap-2">
                  <button type="button" className={solid} disabled={reason.trim().length < 3} onClick={() => void review(doc.id, false)}>Recusar documento</button>
                  <button type="button" className={outline} onClick={() => setRefusing('')}>Voltar</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={outline} onClick={() => void view(doc.storage_path)}>Ver arquivo</button>
                {doc.status !== 'approved' && <button type="button" className={solid} onClick={() => void review(doc.id, true)}>Aprovar</button>}
                {doc.status === 'pending' && <button type="button" className={outline} onClick={() => { setRefusing(doc.id); setReason('') }}>Recusar</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {missing.length > 0 && <p className="mt-2 text-sm text-navy/75"><strong className="text-navy">O aluno ainda não enviou:</strong> {missing.map(documentKindLabel).join('; ')}.</p>}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  )
}

function CertificateFile({ enrollmentId, profileId, studentName, path, onChange }: { enrollmentId: string; profileId: string; studentName: string; path: string; onChange: (status: string) => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const run = async (action: Promise<string>, status: string, done: string) => {
    setBusy(true)
    const problem = await action
    setBusy(false)
    setError(problem)
    setMessage(problem ? '' : done)
    if (problem) return
    setFile(null)
    setConfirmed(false)
    setReplacing(false)
    await onChange(status)
  }

  return (
    <div className="mt-3 rounded-xl bg-mist p-3">
      {path && (
        <>
          <p className="font-semibold text-navy">Certificado anexado</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={outline} onClick={() => void openPrivateFile('certificates', path).then((ok) => setError(ok ? '' : 'Não consegui abrir o arquivo. Tente de novo.'))}>Ver certificado</button>
            {!replacing && <button type="button" className={outline} onClick={() => setReplacing(true)}>Trocar</button>}
            <button type="button" className={outline} disabled={busy} onClick={() => {
              if (window.confirm(`Excluir o certificado de ${studentName}? O arquivo será apagado e o aluno deixa de ver.`)) void run(removeCertificate(enrollmentId), 'not_started', 'Certificado excluído.')
            }}>Excluir</button>
          </div>
        </>
      )}
      {(!path || replacing) && (
        <div className={path ? 'mt-4' : ''}>
          <label className="block text-sm font-semibold text-navy">{path ? 'Novo arquivo' : 'Anexar certificado'} (PDF ou foto, até 10 MB)
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="mt-2 block w-full text-sm font-normal" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(''); setMessage('') }} />
          </label>
          {file && (
            <>
              <label className="mt-3 flex min-h-[44px] items-center gap-2 text-sm text-navy"><input type="checkbox" className="h-5 w-5 shrink-0" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo que a instituição emitiu este certificado para {studentName}</label>
              <button type="button" className={`${solid} mt-2`} disabled={!confirmed || busy || !profileId} onClick={() => void run(attachCertificate(profileId, enrollmentId, file, confirmed), 'Emitido pela instituição', 'Certificado anexado. O aluno já pode abrir.')}>{busy ? 'Enviando' : 'Anexar para o aluno'}</button>
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      {message && <p role="status" className="mt-2 text-sm font-semibold text-navy">{message}</p>}
    </div>
  )
}
