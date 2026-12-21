import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Kpis = {
  leads: number
  paid_enrollments: number
  conversion_percent: number
  revenue_paid_cents: number
  revenue_pending_cents: number
  documents_pending: number
  pix_pending: number
  students_active: number
  utm_sources: Array<{ label: string; total: number }>
  utm_campaigns: Array<{ label: string; total: number }>
}

function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function AdminDashboard() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [data, setData] = useState<Kpis | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setError('O painel aparece quando o projeto novo estiver configurado.')
      return
    }
    void supabase.rpc('admin_dashboard', {
      p_from: from ? new Date(`${from}T00:00:00`).toISOString() : null,
      p_to: to ? new Date(`${to}T23:59:59`).toISOString() : null,
    }).then(({ data: next, error: rpcError }) => {
      if (rpcError) setError('Não foi possível carregar os indicadores.')
      else setData(next as Kpis)
    })
  }, [from, to])

  const cards = data ? [
    ['Leads', String(data.leads)],
    ['Conversão lead → matrícula paga', `${data.conversion_percent}%`],
    ['Receita paga', money(Number(data.revenue_paid_cents))],
    ['Receita pendente', money(Number(data.revenue_pending_cents))],
    ['Documentos para revisar', String(data.documents_pending)],
    ['Pix aguardando', String(data.pix_pending)],
    ['Alunos ativos', String(data.students_active)],
  ] : []

  return (
    <AdminShell title="Painel">
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="text-sm text-navy/70">De <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="ml-2 rounded-xl border border-navy/10 px-3 py-2" /></label>
        <label className="text-sm text-navy/70">Até <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="ml-2 rounded-xl border border-navy/10 px-3 py-2" /></label>
      </div>
      {error && <p className="text-sm text-navy/70">{error}</p>}
      {data && data.leads === 0 && data.paid_enrollments === 0 && <p className="mb-4 text-navy/70">Ainda não há leads nem matrículas neste período.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="text-sm text-navy/60">{label}</p>
            <p className="mt-1 text-2xl font-extrabold text-navy">{value}</p>
          </div>
        ))}
      </div>
      {data && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <UtmList title="Origem (utm_source)" rows={data.utm_sources} />
          <UtmList title="Campanha (utm_campaign)" rows={data.utm_campaigns} />
        </div>
      )}
    </AdminShell>
  )
}

function UtmList({ title, rows }: { title: string; rows: Array<{ label: string; total: number }> }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-card">
      <h2 className="font-extrabold text-navy">{title}</h2>
      {rows.length === 0 ? <p className="mt-2 text-sm text-navy/60">Sem registros.</p> : (
        <ul className="mt-2 space-y-1 text-sm text-navy/80">
          {rows.map((row) => <li key={row.label}>{row.label}: {row.total}</li>)}
        </ul>
      )}
    </div>
  )
}
