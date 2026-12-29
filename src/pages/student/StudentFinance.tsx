import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { paymentProviderLabel, paymentStatusLabel } from '../../lib/statusLabels'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

type Payment = { id: string; status: string; amount_cents: number; provider: string; proof_storage_path: string; enrollment_id: string }
type Enrollment = { id: string; status: string; course_id: string }

export function StudentFinance() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [slugs, setSlugs] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    void (async () => {
      const { data: pay } = await client.from('payments').select('id, status, amount_cents, provider, proof_storage_path, enrollment_id').order('created_at', { ascending: false })
      const { data: rows } = await client.from('enrollments').select('id, status, course_id')
      const courseIds = [...new Set((rows ?? []).map((row) => row.course_id))]
      const { data: courses } = courseIds.length ? await client.from('courses').select('id, slug').in('id', courseIds) : { data: [] }
      setPayments((pay ?? []) as Payment[])
      setEnrollments((rows ?? []) as Enrollment[])
      setSlugs(Object.fromEntries((courses ?? []).map((course) => [course.id, course.slug])))
    })()
  }, [])

  const openProof = async (path: string) => {
    if (!supabase || !path) return
    const { data } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <StudentShell title="Meus pagamentos">
      {enrollments.filter((row) => (row.status === 'aguardando_pagamento' || row.status === 'pagamento_em_analise') && slugs[row.course_id]).map((row) => (
        <p key={row.id} className="mb-3">
          <Link to={`/matricula/${slugs[row.course_id]}`} className="font-bold text-electric">Retomar pagamento</Link>
        </p>
      ))}
      {payments.some((payment) => payment.provider === 'external_link' && payment.status === 'pendente') && (
        <p className="mb-4 rounded-2xl bg-white p-4 text-sm text-navy/80 shadow-card">
          Pagamento por link externo continua pendente. Abrir o link ou voltar dele não aprova a matrícula. A equipe confere o comprovante e o pagamento.
        </p>
      )}
      {payments.length === 0 && <p className="text-navy/70">Nenhum pagamento registrado.</p>}
      <ul className="grid gap-3">
        {payments.map((payment) => (
          <li key={payment.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{paymentStatusLabel(payment.status, Boolean(payment.proof_storage_path))} · {paymentProviderLabel(payment.provider)}</p>
            {payment.amount_cents > 0 && <p className="text-sm text-navy/70">{(payment.amount_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>}
            {payment.proof_storage_path && <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => void openProof(payment.proof_storage_path)}>Ver comprovante</button>}
          </li>
        ))}
      </ul>
    </StudentShell>
  )
}
