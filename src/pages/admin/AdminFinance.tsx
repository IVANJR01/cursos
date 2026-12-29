import { useEffect, useMemo, useState } from 'react'
import { AdminWhatsAppActions } from '../../components/AdminWhatsAppActions'
import { money, paymentNeedsReview } from '../../lib/adminPanel'
import { downloadCsv } from '../../lib/csv'
import { openPrivateFile } from '../../lib/privateFile'
import { paymentProviderLabel, paymentStatusLabel } from '../../lib/statusLabels'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Chips, Notice, outline, Pill, solid } from './ui'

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
type Contact = { name: string; phone: string; courseTitle: string }

const FILTERS = [
  { id: '', label: 'Todos' },
  { id: 'conferir', label: 'Para conferir' },
  { id: 'confirmado', label: 'Confirmados' },
  { id: 'recusado', label: 'Recusados' },
]
const label = (row: Payment) => paymentNeedsReview(row) ? 'Para conferir' : paymentStatusLabel(row.status, Boolean(row.proof_storage_path))

export function AdminFinance() {
  const [rows, setRows] = useState<Payment[] | null>(null)
  const [contacts, setContacts] = useState<Record<string, Contact>>({})
  const [filter, setFilter] = useState('')
  const [refusing, setRefusing] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data, error: loadError } = await supabase.from('payments').select('id, status, provider, amount_cents, proof_storage_path, rejection_reason, created_at, enrollment_id').order('created_at', { ascending: false })
    if (loadError) {
      setError('Não consegui carregar os pagamentos. Atualize a página.')
      return
    }
    const payments = (data ?? []) as Payment[]
    const enrollmentIds = [...new Set(payments.map((row) => row.enrollment_id).filter(Boolean))]
    const next: Record<string, Contact> = {}
    if (enrollmentIds.length > 0) {
      const { data: enrollments } = await supabase.from('enrollments').select('id, profile_id, course_id').in('id', enrollmentIds)
      const profileIds = [...new Set((enrollments ?? []).map((row) => row.profile_id))]
      const courseIds = [...new Set((enrollments ?? []).map((row) => row.course_id))]
      const { data: profiles } = profileIds.length ? await supabase.from('profiles').select('id, full_name, phone').in('id', profileIds) : { data: [] }
      const { data: courses } = courseIds.length ? await supabase.from('courses').select('id, title').in('id', courseIds) : { data: [] }
      const profileMap = Object.fromEntries((profiles ?? []).map((row) => [row.id, row]))
      const courseMap = Object.fromEntries((courses ?? []).map((row) => [row.id, row.title]))
      for (const enrollment of enrollments ?? []) {
        const person = profileMap[enrollment.profile_id]
        next[enrollment.id] = { name: person?.full_name ?? '', phone: person?.phone ?? '', courseTitle: courseMap[enrollment.course_id] ?? '' }
      }
    }
    setContacts(next)
    setRows(payments)
  }

  useEffect(() => { void load() }, [])

  // O que espera decisão vem primeiro.
  const shown = useMemo(() => (rows ?? [])
    .filter((row) => !filter || (filter === 'conferir' ? paymentNeedsReview(row) : row.status === filter))
    .sort((a, b) => Number(paymentNeedsReview(b)) - Number(paymentNeedsReview(a))), [rows, filter])

  const openProof = async (path: string) => {
    setError(await openPrivateFile('payment-proofs', path) ? '' : 'Não consegui abrir o comprovante. Tente de novo.')
  }

  const review = async (id: string, approve: boolean) => {
    if (!supabase) return
    const payload = { p_payment_id: id, p_approve: approve, p_reason: approve ? '' : reason }
    const reviewed = await supabase.rpc('review_manual_payment', payload)
    const missingRpc = Boolean(reviewed.error && /schema cache|Could not find/i.test(reviewed.error.message))
    const rpcError = missingRpc ? (await supabase.rpc('review_pix_payment', payload)).error : reviewed.error
    setError(rpcError?.message ?? '')
    if (rpcError) return
    setRefusing('')
    setReason('')
    await load()
  }

  const exportCsv = () => downloadCsv('pagamentos.csv', ['aluno', 'curso', 'situacao', 'forma', 'valor', 'data'], shown.map((row) => [
    contacts[row.enrollment_id]?.name ?? '', contacts[row.enrollment_id]?.courseTitle ?? '', label(row), paymentProviderLabel(row.provider),
    (row.amount_cents / 100).toFixed(2).replace('.', ','), new Date(row.created_at).toLocaleDateString('pt-BR'),
  ]))

  return (
    <AdminShell title="Pagamentos">
      <p className="mb-4 max-w-2xl text-navy/75">Confira no seu banco se o dinheiro caiu antes de confirmar. A confirmação ativa a matrícula do aluno.</p>
      <Notice error={error} />
      {rows && rows.length > 0 && (
        <div className="mb-4 grid gap-3 sm:flex sm:items-center sm:justify-between">
          <Chips label="Mostrar" value={filter} onChange={setFilter} options={FILTERS.map((item) => item.id === 'conferir' ? { ...item, total: rows.filter(paymentNeedsReview).length } : item)} />
          <button type="button" className={outline} onClick={exportCsv}>Baixar planilha</button>
        </div>
      )}
      {!rows && !error && <div className="skeleton h-28" />}
      {rows && shown.length === 0 && <p className="rounded-2xl bg-white p-5 text-navy/75 shadow-card">{rows.length === 0 ? 'Nenhum pagamento ainda. Quando um aluno enviar o comprovante, ele aparece aqui.' : 'Nenhum pagamento com esse filtro.'}</p>}
      <ul className="grid gap-3">
        {shown.map((row) => {
          const contact = contacts[row.enrollment_id]
          const waiting = paymentNeedsReview(row)
          return (
            <li key={row.id} className="rounded-2xl bg-white p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-extrabold text-navy">{contact?.name || 'Aluno sem nome'}</p>
                  <p className="text-sm text-navy/75">{[contact?.courseTitle, paymentProviderLabel(row.provider), new Date(row.created_at).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-lg font-extrabold text-navy">{money(row.amount_cents)}</p>
                  <Pill tone={waiting ? 'wait' : row.status === 'confirmado' ? 'good' : row.status === 'recusado' ? 'bad' : 'idle'}>{label(row)}</Pill>
                </div>
              </div>
              {waiting && row.provider === 'external_link' && !row.proof_storage_path && <p className="mt-2 text-sm text-navy/75">O aluno abriu o link de pagamento. Confira na plataforma do link se ele pagou.</p>}
              {row.rejection_reason && <p className="mt-2 text-sm text-navy/75">Motivo da recusa: {row.rejection_reason}</p>}
              {refusing === row.id ? (
                <div className="mt-3">
                  <label className="block text-sm font-semibold text-navy">Por que o pagamento foi recusado?
                    <input autoFocus value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex.: o valor não caiu na conta" className="field" />
                  </label>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={solid} disabled={reason.trim().length < 3} onClick={() => void review(row.id, false)}>Recusar pagamento</button>
                    <button type="button" className={outline} onClick={() => setRefusing('')}>Voltar</button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {row.proof_storage_path && <button type="button" className={outline} onClick={() => void openProof(row.proof_storage_path)}>Ver comprovante</button>}
                  {waiting && <button type="button" className={solid} onClick={() => void review(row.id, true)}>Confirmar pagamento</button>}
                  {waiting && <button type="button" className={outline} onClick={() => { setRefusing(row.id); setReason('') }}>Recusar</button>}
                </div>
              )}
              <details className="mt-3">
                <summary className="cursor-pointer py-2 text-sm font-bold text-electric">Falar com o aluno</summary>
                <AdminWhatsAppActions
                  phone={contact?.phone ?? ''}
                  name={contact?.name ?? ''}
                  courseTitle={contact?.courseTitle ?? ''}
                  enrollmentId={row.enrollment_id}
                  rejectionReason={row.rejection_reason}
                  only={row.status === 'confirmado' ? ['proof'] : row.status === 'recusado' ? ['rejected'] : ['reminder']}
                />
              </details>
            </li>
          )
        })}
      </ul>
    </AdminShell>
  )
}
