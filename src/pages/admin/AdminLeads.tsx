import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AdminWhatsAppActions } from '../../components/AdminWhatsAppActions'
import { LEAD_STAGES } from '../../lib/adminPanel'
import { phoneLooksValid } from '../../lib/conversion'
import { whatsappHref } from '../../lib/csv'
import { supabase } from '../../lib/supabase'
import { leadAnswers, leadOpener } from '../../../supabase/functions/_shared/leadAnswers'
import { AdminShell } from './AdminShell'
import { Chips, Dialog, Notice, outline, solid } from './ui'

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

const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function Answers({ lead }: { lead: Lead }) {
  const answers = leadAnswers(lead.source, lead.stage_interest)
  if (answers.length === 0) return <p className="mt-2 text-sm text-navy/75">Só deixou o contato, não respondeu às perguntas.</p>
  return (
    <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      {answers.map((item) => (
        <div key={item.id}>
          <dt className="inline text-navy/75">{item.question}: </dt>
          <dd className="inline font-bold text-navy">{item.answer}</dd>
        </div>
      ))}
    </dl>
  )
}

export function AdminLeads() {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [params] = useSearchParams()
  const [status, setStatus] = useState(params.get('situacao') ?? '')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Lead | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const [contacts, people] = await Promise.all([
      supabase.from('leads').select('id, full_name, phone, stage_interest, source, utm_source, utm_campaign, status, notes, assigned_to, created_at').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, email').in('role', ['admin', 'atendente']),
    ])
    if (contacts.error) setError('Não consegui carregar os contatos. Atualize a página.')
    else setLeads((contacts.data ?? []) as Lead[])
    setStaff((people.data ?? []) as Staff[])
  }

  useEffect(() => { void load() }, [])

  const found = useMemo(() => {
    const text = plain(query.trim())
    const digits = query.replace(/\D/g, '')
    return (leads ?? []).filter((lead) => !text || plain(lead.full_name).includes(text) || (digits.length > 3 && lead.phone.replace(/\D/g, '').includes(digits)))
  }, [leads, query])
  const shown = status ? found.filter((lead) => lead.status === status) : found

  const update = async (lead: Lead) => {
    if (!supabase) return false
    const { error: rpcError } = await supabase.rpc('admin_update_lead', { p_lead_id: lead.id, p_status: lead.status, p_notes: lead.notes, p_assigned_to: lead.assigned_to })
    setError(rpcError?.message ?? '')
    await load()
    return !rpcError
  }

  return (
    <AdminShell title="Contatos">
      <p className="mb-4 max-w-2xl text-navy/75">Pessoas que deixaram o WhatsApp no site. Chame, converse e marque em que ponto a conversa está.</p>
      <Notice error={open ? '' : error} />
      {leads && leads.length > 0 && (
        <div className="mb-4 grid gap-3">
          <input type="search" aria-label="Buscar contato" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome ou telefone" className="field !mt-0" />
          <Chips label="Situação" value={status} onChange={setStatus} options={[{ id: '', label: 'Todos', total: found.length }, ...LEAD_STAGES.map((item) => ({ ...item, total: found.filter((lead) => lead.status === item.id).length }))]} />
        </div>
      )}
      {!leads && !error && <div className="skeleton h-28" />}
      {leads && shown.length === 0 && <p className="rounded-2xl bg-white p-5 text-navy/75 shadow-card">{leads.length === 0 ? 'Nenhum contato ainda. Quando alguém preencher o formulário do site, aparece aqui.' : 'Nenhum contato com esse filtro.'}</p>}
      <ul className="grid gap-3">
        {shown.map((lead) => {
          const href = phoneLooksValid(lead.phone) ? whatsappHref(lead.phone, leadOpener(lead.full_name, lead.source, lead.stage_interest)) : null
          return (
            <li key={lead.id} className="rounded-2xl bg-white p-4 shadow-card md:flex md:items-center md:justify-between md:gap-4">
              <div className="min-w-0">
                <p className="font-extrabold text-navy">{lead.full_name}</p>
                <p className="text-sm text-navy/75">{[lead.stage_interest, lead.phone, when(lead.created_at)].filter(Boolean).join(' · ')}</p>
                <Answers lead={lead} />
                {lead.notes && <p className="mt-1 line-clamp-2 text-sm text-navy/75">Anotação: {lead.notes}</p>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 md:mt-0 md:flex md:shrink-0">
                <select className="col-span-2 min-h-[44px] rounded-xl border border-navy/20 bg-white px-3 text-sm font-semibold" value={lead.status} onChange={(event) => void update({ ...lead, status: event.target.value })} aria-label={`Situação de ${lead.full_name}`}>
                  {LEAD_STAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
                {href && <a href={href} target="_blank" rel="noopener noreferrer" className={solid}><span className="sm:hidden">WhatsApp</span><span className="hidden sm:inline">Chamar no WhatsApp</span></a>}
                <button type="button" className={outline} onClick={() => { setError(''); setOpen(lead) }}>Abrir ficha</button>
              </div>
            </li>
          )
        })}
      </ul>
      {open && (
        <Dialog title={open.full_name} onClose={() => setOpen(null)}>
          <p className="mt-1 text-sm text-navy/75">{[open.phone, open.stage_interest].filter(Boolean).join(' · ')}</p>
          <p className="text-sm text-navy/75">Veio de: {[open.utm_source || (open.source.startsWith('percurso') ? 'perguntas do site' : 'formulário do site'), open.utm_campaign].filter(Boolean).join(', ')}</p>
          <Answers lead={open} />
          <label className="mt-4 block text-sm font-semibold text-navy">Anotações da equipe
            <textarea value={open.notes} onChange={(event) => setOpen({ ...open, notes: event.target.value })} className="field" rows={4} />
          </label>
          {staff.length > 1 && (
            <label className="mt-3 block text-sm font-semibold text-navy">Quem está atendendo
              <select className="field" value={open.assigned_to ?? ''} onChange={(event) => setOpen({ ...open, assigned_to: event.target.value || null })}>
                <option value="">Ninguém ainda</option>
                {staff.map((person) => <option key={person.id} value={person.id}>{person.full_name || person.email}</option>)}
              </select>
            </label>
          )}
          <div className="mt-3"><Notice error={error} /></div>
          <button type="button" className="btn-dark w-full" onClick={() => void update(open).then((ok) => { if (ok) setOpen(null) })}>Salvar</button>
          <AdminWhatsAppActions phone={open.phone} name={open.full_name} stage={open.stage_interest} only={['welcome', 'reminder']} welcome={leadOpener(open.full_name, open.source, open.stage_interest)} />
        </Dialog>
      )}
    </AdminShell>
  )
}
