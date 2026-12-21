import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Row = {
  id: string
  status: string
  exam_url_override: string
  certificate_status: string
  certificate_code: string
  certificate_url: string
  course_title: string
  course_id: string
  student_name: string
  student_email: string | null
  paid: boolean
  docs_approved: boolean
  exam_ready: boolean
}

const STATUSES = ['rascunho', 'aguardando_pagamento', 'pagamento_em_analise', 'ativa', 'concluida', 'cancelada', 'reprovada']

export function AdminEnrollments() {
  const [rows, setRows] = useState<Row[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState('')
  const [open, setOpen] = useState<Row | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data, error: rpcError } = await supabase.rpc('admin_list_enrollments')
    if (rpcError) setError('Não foi possível carregar as matrículas.')
    else setRows((data ?? []) as Row[])
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => rows.filter((row) => {
    const hay = `${row.student_name} ${row.student_email ?? ''} ${row.course_title}`.toLowerCase()
    if (query && !hay.includes(query.toLowerCase())) return false
    if (status && row.status !== status) return false
    if (pending === 'pagamento' && row.paid) return false
    if (pending === 'documentos' && row.docs_approved) return false
    return true
  }), [rows, query, status, pending])

  const save = async () => {
    if (!supabase || !open) return
    const { error: rpcError } = await supabase.rpc('admin_update_enrollment', {
      p_enrollment_id: open.id,
      p_status: open.status,
      p_exam_url_override: open.exam_url_override,
      p_certificate_status: open.certificate_status,
      p_certificate_code: open.certificate_code,
      p_certificate_url: open.certificate_url,
    })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      setOpen(null)
      await load()
    }
  }

  return (
    <AdminShell title="Matrículas">
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar aluno ou curso" className="rounded-xl border border-navy/10 px-3 py-2 text-sm" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os status</option>
          {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={pending} onChange={(e) => setPending(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todas as pendências</option>
          <option value="pagamento">Pagamento pendente</option>
          <option value="documentos">Documentos pendentes</option>
        </select>
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {filtered.length === 0 && <p className="text-navy/70">Nenhuma matrícula neste filtro.</p>}
      <ul className="grid gap-3">
        {filtered.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-extrabold text-navy">{row.student_name || row.student_email}</p>
            <p className="text-sm text-navy/70">{row.course_title} · {row.status}</p>
            <p className="mt-1 text-sm text-navy/70">{row.exam_ready ? 'Prova liberável: pagamento confirmado e documentos aprovados.' : 'Prova ainda bloqueada pela regra de pagamento e documentos.'}</p>
            <button type="button" className="mt-2 font-bold text-electric" onClick={() => setOpen(row)}>Editar</button>
          </li>
        ))}
      </ul>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end bg-navy/40 sm:items-center sm:justify-center">
          <div className="w-full rounded-t-3xl bg-white p-5 sm:max-w-lg sm:rounded-3xl">
            <label className="block text-sm font-semibold">Status
              <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.status} onChange={(e) => setOpen({ ...open, status: e.target.value })}>
                {STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="mt-3 block text-sm font-semibold">Link da prova
              <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.exam_url_override} onChange={(e) => setOpen({ ...open, exam_url_override: e.target.value })} />
            </label>
            <label className="mt-3 block text-sm font-semibold">Status do certificado
              <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.certificate_status} onChange={(e) => setOpen({ ...open, certificate_status: e.target.value })} />
            </label>
            <label className="mt-3 block text-sm font-semibold">Código
              <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.certificate_code} onChange={(e) => setOpen({ ...open, certificate_code: e.target.value })} />
            </label>
            <label className="mt-3 block text-sm font-semibold">URL do certificado
              <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.certificate_url} onChange={(e) => setOpen({ ...open, certificate_url: e.target.value })} />
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" className="rounded-2xl bg-navy px-4 py-2 font-bold text-white" onClick={() => void save()}>Salvar</button>
              <button type="button" className="px-4 py-2 font-bold" onClick={() => setOpen(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}
