import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Doc = {
  id: string
  kind: string
  status: string
  rejection_reason: string
  storage_path: string
  profile_id: string
}

export function AdminDocuments() {
  const [rows, setRows] = useState<Doc[]>([])
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [reason, setReason] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data } = await supabase.from('student_documents').select('id, kind, status, rejection_reason, storage_path, profile_id').order('updated_at', { ascending: false })
    setRows((data ?? []) as Doc[])
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => rows.filter((row) => {
    if (status && row.status !== status) return false
    if (kind && row.kind !== kind) return false
    return true
  }), [rows, status, kind])

  const openDoc = async (path: string) => {
    if (!supabase) return
    const { data } = await supabase.storage.from('student-documents').createSignedUrl(path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  const review = async (id: string, approve: boolean) => {
    if (!supabase) return
    const { error: rpcError } = await supabase.rpc('review_student_document', {
      p_document_id: id,
      p_approve: approve,
      p_reason: reason[id] ?? '',
    })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
    }
  }

  return (
    <AdminShell title="Documentos">
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os status</option>
          <option value="pending">Pendente</option>
          <option value="approved">Aprovado</option>
          <option value="rejected">Recusado</option>
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os tipos</option>
          {['rg_front', 'rg_back', 'cpf', 'address_proof', 'school_transcript', 'other'].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {filtered.length === 0 && <p className="text-navy/70">Nenhum documento neste filtro.</p>}
      <ul className="grid gap-3">
        {filtered.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{row.kind} · {row.status}</p>
            <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => void openDoc(row.storage_path)}>Ver arquivo</button>
            {row.status !== 'approved' && (
              <div className="mt-3 space-y-2">
                <input value={reason[row.id] ?? ''} onChange={(e) => setReason((prev) => ({ ...prev, [row.id]: e.target.value }))} placeholder="Motivo da recusa" className="w-full rounded-xl border border-navy/10 px-3 py-2 text-sm" />
                <div className="flex gap-2">
                  <button type="button" className="rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => void review(row.id, true)}>Aprovar</button>
                  <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" onClick={() => void review(row.id, false)}>Recusar</button>
                </div>
              </div>
            )}
            {row.rejection_reason && <p className="mt-2 text-sm text-red-600">{row.rejection_reason}</p>}
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
