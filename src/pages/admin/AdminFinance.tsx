import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { AdminWhatsAppActions } from '../../components/AdminWhatsAppActions'
import { downloadCsv } from '../../lib/csv'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Payment = {
  id: string
  status: string
  provider: string
  amount_cents: number
  proof_storage_path: string
  rejection_reason: string
  created_at: string
  enrollment_id: string
}

export function AdminFinance() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Payment[]>([])
  const [contacts, setContacts] = useState<Record<string, { name: string; phone: string; courseTitle: string }>>({})
  const [status, setStatus] = useState('')
  const [provider, setProvider] = useState('')
  const [reason, setReason] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data } = await supabase.from('payments').select('id, status, provider, amount_cents, proof_storage_path, rejection_reason, created_at, enrollment_id').order('created_at', { ascending: false })
    const payments = (data ?? []) as Payment[]
    setRows(payments)
    const enrollmentIds = [...new Set(payments.map((row) => row.enrollment_id).filter(Boolean))]
    if (enrollmentIds.length === 0) {
      setContacts({})
      return
    }
    const { data: enrollments } = await supabase.from('enrollments').select('id, profile_id, course_id').in('id', enrollmentIds)
    const profileIds = [...new Set((enrollments ?? []).map((row) => row.profile_id))]
    const courseIds = [...new Set((enrollments ?? []).map((row) => row.course_id))]
    const { data: profiles } = profileIds.length ? await supabase.from('profiles').select('id, full_name, phone').in('id', profileIds) : { data: [] }
    const { data: courses } = courseIds.length ? await supabase.from('courses').select('id, title').in('id', courseIds) : { data: [] }
    const profileMap = Object.fromEntries((profiles ?? []).map((row) => [row.id, row]))
    const courseMap = Object.fromEntries((courses ?? []).map((row) => [row.id, row.title]))
    const next: Record<string, { name: string; phone: string; courseTitle: string }> = {}
    for (const enrollment of enrollments ?? []) {
      const person = profileMap[enrollment.profile_id]
      next[enrollment.id] = {
        name: person?.full_name ?? '',
        phone: person?.phone ?? '',
        courseTitle: courseMap[enrollment.course_id] ?? '',
      }
    }
    setContacts(next)
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => rows.filter((row) => {
    if (status && row.status !== status) return false
    if (provider && row.provider !== provider) return false
    return true
  }), [rows, status, provider])

  const openProof = async (path: string) => {
    if (!supabase || !path) return
    const { data } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  const review = async (id: string, approve: boolean) => {
    if (!supabase) return
    const payload = { p_payment_id: id, p_approve: approve, p_reason: reason[id] ?? '' }
    const reviewed = await supabase.rpc('review_manual_payment', payload)
    const missingRpc = Boolean(reviewed.error && /review_manual_payment|schema cache|Could not find/i.test(reviewed.error.message))
    const rpcError = missingRpc
      ? (await supabase.rpc('review_pix_payment', payload)).error
      : reviewed.error
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
    }
  }

  return (
    <AdminShell title="Recebimentos">
      {profile?.role === 'admin' && (
        <p className="mb-4 text-sm text-navy/70">
          Cadastro das formas de pagamento:{' '}
          <Link to="/admin/pagamentos" className="font-bold text-electric">abrir Formas de pagamento</Link>
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os status</option>
          {['pendente', 'em_analise', 'confirmado', 'recusado', 'estornado'].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={provider} onChange={(e) => setProvider(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os provedores</option>
          <option value="pix_manual">Pix manual</option>
          <option value="external_link">Link externo</option>
          <option value="mercadopago">Mercado Pago</option>
        </select>
        <button
          type="button"
          className="rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white"
          onClick={() => downloadCsv('pagamentos.csv', ['id', 'status', 'provedor', 'valor_centavos', 'criado_em'], filtered.map((row) => [row.id, row.status, row.provider, row.amount_cents, row.created_at]))}
        >
          Exportar CSV
        </button>
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {filtered.length === 0 && <p className="text-navy/70">Nenhum pagamento neste filtro.</p>}
      <ul className="grid gap-3">
        {filtered.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{row.status} · {row.provider || 'pagamento'}</p>
            <p className="text-sm text-navy/70">{row.amount_cents > 0 ? (row.amount_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'Valor indisponível'}</p>
            {row.proof_storage_path && <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => void openProof(row.proof_storage_path)}>Ver comprovante</button>}
            {(row.provider === 'pix_manual' || row.provider === 'external_link') && row.status === 'pendente' && (
              <div className="mt-3 space-y-2">
                <input value={reason[row.id] ?? ''} onChange={(e) => setReason((prev) => ({ ...prev, [row.id]: e.target.value }))} placeholder="Motivo da recusa" className="w-full rounded-xl border border-navy/10 px-3 py-2 text-sm" />
                <div className="flex gap-2">
                  <button type="button" className="rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => void review(row.id, true)}>Aprovar</button>
                  <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" onClick={() => void review(row.id, false)}>Recusar</button>
                </div>
              </div>
            )}
            {row.rejection_reason && <p className="mt-2 text-sm text-red-600">{row.rejection_reason}</p>}
            <AdminWhatsAppActions
              phone={contacts[row.enrollment_id]?.phone ?? ''}
              name={contacts[row.enrollment_id]?.name ?? ''}
              courseTitle={contacts[row.enrollment_id]?.courseTitle ?? ''}
              enrollmentId={row.enrollment_id}
              rejectionReason={row.rejection_reason}
            />
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
