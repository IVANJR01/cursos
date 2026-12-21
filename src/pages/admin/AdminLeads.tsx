import { useEffect, useMemo, useState } from 'react'
import { whatsappHref } from '../../lib/csv'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

const STAGES = [
  { id: 'novo', label: 'Novo' },
  { id: 'em_contato', label: 'Em contato' },
  { id: 'qualificado', label: 'Qualificado' },
  { id: 'matriculado', label: 'Matriculado' },
  { id: 'perdido', label: 'Perdido' },
]

type Lead = {
  id: string
  full_name: string
  phone: string
  stage_interest: string
  source: string
  utm_source: string
  utm_campaign: string
  status: string
  notes: string
  assigned_to: string | null
  created_at: string
}

type Staff = { id: string; full_name: string; email: string | null }

export function AdminLeads() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [status, setStatus] = useState('')
  const [stage, setStage] = useState('')
  const [utm, setUtm] = useState('')
  const [assignee, setAssignee] = useState('')
  const [open, setOpen] = useState<Lead | null>(null)
  const [history, setHistory] = useState<Array<{ from_status: string; to_status: string; created_at: string }>>([])
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data } = await supabase.from('leads').select('id, full_name, phone, stage_interest, source, utm_source, utm_campaign, status, notes, assigned_to, created_at').order('created_at', { ascending: false })
    const { data: people } = await supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'atendente'])
    setLeads((data ?? []) as Lead[])
    setStaff((people ?? []) as Staff[])
  }

  useEffect(() => { void load() }, [])

  const filtered = useMemo(() => leads.filter((lead) => {
    if (status && lead.status !== status) return false
    if (stage && lead.stage_interest !== stage) return false
    if (utm && lead.utm_source !== utm && lead.utm_campaign !== utm) return false
    if (assignee && lead.assigned_to !== assignee) return false
    return true
  }), [leads, status, stage, utm, assignee])

  const openLead = async (lead: Lead) => {
    setOpen(lead)
    setNotes(lead.notes)
    if (!supabase) return
    const { data } = await supabase.from('lead_status_history').select('from_status, to_status, created_at').eq('lead_id', lead.id).order('created_at', { ascending: false })
    setHistory((data ?? []) as Array<{ from_status: string; to_status: string; created_at: string }>)
  }

  const save = async (nextStatus = open?.status ?? 'novo', assigned = open?.assigned_to ?? null) => {
    if (!supabase || !open) return
    const { error: rpcError } = await supabase.rpc('admin_update_lead', {
      p_lead_id: open.id,
      p_status: nextStatus,
      p_notes: notes,
      p_assigned_to: assigned,
    })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
      setOpen(null)
    }
  }

  const move = async (lead: Lead, next: string) => {
    if (!supabase) return
    await supabase.rpc('admin_update_lead', { p_lead_id: lead.id, p_status: next, p_notes: lead.notes, p_assigned_to: lead.assigned_to })
    await load()
  }

  return (
    <AdminShell title="Leads">
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todas as etapas</option>
          {STAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <select value={stage} onChange={(e) => setStage(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os níveis</option>
          <option value="fundamental">Fundamental</option>
          <option value="medio">Médio</option>
        </select>
        <input value={utm} onChange={(e) => setUtm(e.target.value)} placeholder="Origem ou campanha" className="rounded-xl border border-navy/10 px-3 py-2 text-sm" />
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="rounded-xl border border-navy/10 px-3 py-2 text-sm">
          <option value="">Todos os atendentes</option>
          {staff.map((person) => <option key={person.id} value={person.id}>{person.full_name || person.email}</option>)}
        </select>
      </div>
      {filtered.length === 0 && <p className="text-navy/70">Nenhum lead neste filtro.</p>}
      <div className="grid gap-3 md:grid-cols-5">
        {STAGES.map((column) => (
          <section key={column.id} className="rounded-2xl bg-white p-3 shadow-card">
            <h2 className="text-sm font-extrabold text-navy">{column.label}</h2>
            <ul className="mt-2 space-y-2">
              {filtered.filter((lead) => lead.status === column.id).map((lead) => (
                <li key={lead.id} className="rounded-xl bg-mist p-2">
                  <button type="button" className="text-left text-sm font-bold text-navy" onClick={() => void openLead(lead)}>{lead.full_name}</button>
                  <select className="mt-2 w-full rounded-lg border border-navy/10 px-2 py-1 text-xs" value={lead.status} onChange={(e) => void move(lead, e.target.value)} aria-label={`Etapa de ${lead.full_name}`}>
                    {STAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-card">
        <table className="min-w-full text-left text-sm">
          <thead className="text-navy/60"><tr><th className="p-3">Nome</th><th className="p-3">Etapa</th><th className="p-3">Nível</th><th className="p-3">Origem</th></tr></thead>
          <tbody>
            {filtered.map((lead) => (
              <tr key={lead.id} className="border-t border-navy/5">
                <td className="p-3"><button type="button" className="font-bold text-electric" onClick={() => void openLead(lead)}>{lead.full_name}</button></td>
                <td className="p-3">{lead.status}</td>
                <td className="p-3">{lead.stage_interest || '—'}</td>
                <td className="p-3">{lead.utm_source || lead.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end bg-navy/40 sm:items-center sm:justify-center" role="dialog" aria-label="Detalhe do lead">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-lg sm:rounded-3xl">
            <h2 className="text-xl font-extrabold text-navy">{open.full_name}</h2>
            <p className="text-sm text-navy/70">{open.phone}</p>
            {whatsappHref(open.phone, `Olá, ${open.full_name}. Sobre a etapa ${open.status} do seu atendimento.`) ? (
              <a className="mt-3 inline-block font-bold text-electric" href={whatsappHref(open.phone, `Olá, ${open.full_name}. Sobre a etapa ${open.status} do seu atendimento.`) ?? undefined} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            ) : <p className="mt-3 text-sm text-navy/60">Telefone ausente ou inválido. O WhatsApp não foi aberto.</p>}
            <label className="mt-4 block text-sm font-semibold text-navy">Notas internas
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-navy/10 p-3" rows={4} />
            </label>
            <label className="mt-3 block text-sm font-semibold text-navy">Atendente
              <select className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2" value={open.assigned_to ?? ''} onChange={(e) => setOpen({ ...open, assigned_to: e.target.value || null })}>
                <option value="">Sem atendente</option>
                {staff.map((person) => <option key={person.id} value={person.id}>{person.full_name || person.email}</option>)}
              </select>
            </label>
            <ul className="mt-3 space-y-1 text-xs text-navy/60">
              {history.map((item) => <li key={item.created_at}>{item.from_status || '—'} → {item.to_status}</li>)}
            </ul>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" className="rounded-2xl bg-navy px-4 py-2 font-bold text-white" onClick={() => void save(open.status, open.assigned_to)}>Salvar</button>
              <button type="button" className="rounded-2xl px-4 py-2 font-bold text-navy" onClick={() => setOpen(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}
