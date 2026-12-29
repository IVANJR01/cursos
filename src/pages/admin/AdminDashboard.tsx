import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { money, paymentNeedsReview, setupTasks } from '../../lib/adminPanel'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Card, Notice } from './ui'

type Kpis = { leads: number; paid_enrollments: number; revenue_paid_cents: number; revenue_pending_cents: number; students_active: number; utm_sources: Array<{ label: string; total: number }> }
type Todo = { contacts: number; payments: number; documents: number }
type Setup = ReturnType<typeof setupTasks>

const PERIODS = [{ id: '30', label: 'Últimos 30 dias' }, { id: '7', label: 'Últimos 7 dias' }, { id: '', label: 'Desde o início' }]

async function loadTodo(): Promise<Todo | null> {
  if (!supabase) return null
  const [contacts, payments, documents] = await Promise.all([
    supabase.from('leads').select('id').eq('status', 'novo'),
    supabase.from('payments').select('status, provider, proof_storage_path').eq('status', 'pendente'),
    supabase.from('student_documents').select('id').eq('status', 'pending'),
  ])
  if (contacts.error || payments.error || documents.error) return null
  return {
    contacts: contacts.data?.length ?? 0,
    payments: (payments.data ?? []).filter(paymentNeedsReview).length,
    documents: documents.data?.length ?? 0,
  }
}

async function loadSetup(): Promise<Setup | null> {
  if (!supabase) return null
  const [settings, offers, courses, methods, exams] = await Promise.all([
    supabase.rpc('admin_get_settings'),
    supabase.from('offers').select('course_id, price_cents, active'),
    supabase.from('courses').select('id').eq('is_published', true),
    supabase.rpc('admin_list_payment_methods'),
    supabase.rpc('admin_offer_exam_urls'),
  ])
  if (settings.error || offers.error || courses.error || methods.error || exams.error) return null
  const site = (settings.data ?? {}) as Record<string, unknown>
  const text = (key: string) => String(site[key] ?? '').trim()
  const pay = (methods.data ?? {}) as { methods?: Array<{ is_active?: boolean; status_badge?: string }>; fallback_active?: boolean; legacy_pix_configured?: boolean; mercadopago_ready?: boolean }
  const published = new Set((courses.data ?? []).map((row) => row.id))
  return setupTasks({
    whatsapp: text('whatsapp_number'),
    institutionComplete: ['certifying_institution_name', 'certifying_institution_cnpj', 'authorization_act', 'authorization_modality'].every((key) => text(key)),
    pricedOffers: (offers.data ?? []).filter((offer) => offer.active && offer.price_cents > 0 && published.has(offer.course_id)).length,
    activeMethods: pay.fallback_active
      ? Number(Boolean(pay.legacy_pix_configured)) + Number(Boolean(pay.mercadopago_ready))
      : (pay.methods ?? []).filter((method) => method.is_active && method.status_badge === 'ativa').length,
    hasExamUrl: Boolean(text('default_exam_url')) || ((exams.data ?? []) as Array<{ default_exam_url: string }>).some((row) => Boolean(row.default_exam_url)),
  })
}

export function AdminDashboard() {
  const { profile } = useAuth()
  const admin = profile?.role === 'admin'
  const [period, setPeriod] = useState('30')
  const [kpis, setKpis] = useState<Kpis | null>(null)
  const [todo, setTodo] = useState<Todo | null>(null)
  const [setup, setSetup] = useState<Setup | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void loadTodo().then((next) => {
      if (next) setTodo(next)
      else setError('Não consegui carregar as tarefas. Atualize a página.')
    })
    if (admin) void loadSetup().then(setSetup)
  }, [admin])

  useEffect(() => {
    if (!supabase) return
    const from = period ? new Date(Date.now() - Number(period) * 86_400_000).toISOString() : null
    void supabase.rpc('admin_dashboard', { p_from: from, p_to: null }).then(({ data, error: rpcError }) => {
      if (rpcError) setError('Não consegui carregar os números. Atualize a página.')
      else setKpis(data as Kpis)
    })
  }, [period])

  const tasks = todo ? [
    { total: todo.contacts, one: 'contato novo para chamar', many: 'contatos novos para chamar', to: '/admin/leads?situacao=novo' },
    { total: todo.payments, one: 'pagamento para conferir', many: 'pagamentos para conferir', to: '/admin/financeiro' },
    { total: todo.documents, one: 'documento para analisar', many: 'documentos para analisar', to: '/admin/matriculas?filtro=documentos' },
  ].filter((item) => item.total > 0) : []
  const missing = setup?.filter((item) => !item.done) ?? []

  return (
    <AdminShell title="Hoje">
      <Notice error={error} />
      <div className="grid gap-5">
        <Card title="Para fazer agora">
          {!todo && !error && <div className="skeleton mt-3 h-14" />}
          {todo && tasks.length === 0 && <p className="mt-2 text-navy/75">Nada esperando por você. Contatos, comprovantes e documentos novos aparecem aqui.</p>}
          <ul className="mt-3 grid gap-2">
            {tasks.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl bg-sun/30 px-4 py-3 font-bold text-navy hover:bg-sun/45">
                  <span><span className="mr-2 text-xl font-extrabold">{item.total}</span>{item.total === 1 ? item.one : item.many}</span>
                  <span className="text-sm text-electric-600">Abrir</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {admin && setup && missing.length > 0 && (
          <Card title="Falta para começar a vender">
            <p className="mt-1 text-sm text-navy/70">{setup.length - missing.length} de {setup.length} prontos</p>
            <ul className="mt-3 divide-y divide-navy/10">
              {missing.map((item) => (
                <li key={item.id}>
                  <Link to={item.to} className="flex min-h-[64px] items-center justify-between gap-3 py-3 text-navy">
                    <span><strong className="block">{item.title}</strong><span className="text-sm text-navy/70">{item.why}</span></span>
                    <span className="shrink-0 text-sm font-bold text-electric">Preencher</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="!text-lg font-extrabold text-navy">Resultado</h2>
            <select aria-label="Período" value={period} onChange={(event) => setPeriod(event.target.value)} className="min-h-[44px] rounded-xl border border-navy/15 bg-white px-3 text-sm">
              {PERIODS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
          {kpis && (
            <>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                {[
                  ['Recebido', money(Number(kpis.revenue_paid_cents))],
                  ['A confirmar', money(Number(kpis.revenue_pending_cents))],
                  ['Contatos', String(kpis.leads)],
                  ['Alunos ativos', String(kpis.students_active)],
                ].map(([label, value]) => (
                  <div key={label}><dt className="text-sm text-navy/70">{label}</dt><dd className="mt-1 text-xl font-extrabold text-navy">{value}</dd></div>
                ))}
              </dl>
              {kpis.utm_sources.length > 0 && <p className="mt-5 text-sm text-navy/75"><strong className="text-navy">De onde vieram os contatos:</strong> {kpis.utm_sources.map((row) => `${row.label} (${row.total})`).join(', ')}</p>}
            </>
          )}
        </Card>
      </div>
    </AdminShell>
  )
}
