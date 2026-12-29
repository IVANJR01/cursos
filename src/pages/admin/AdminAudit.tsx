import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Log = {
  id: string
  actor_id: string | null
  action: string
  entity: string
  entity_id: string | null
  before_state: unknown
  after_state: unknown
  created_at: string
}

const PAGE = 20

export function AdminAudit() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Log[]>([])
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (!supabase || profile?.role !== 'admin') return
    let query = supabase.from('audit_logs').select('id, actor_id, action, entity, entity_id, before_state, after_state, created_at').order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    if (action) query = query.eq('action', action)
    if (entity) query = query.eq('entity', entity)
    void query.then(({ data }) => setRows((data ?? []) as Log[]))
  }, [action, entity, page, profile])

  if (profile?.role !== 'admin') {
    return <AdminShell title="Histórico de alterações"><p className="text-navy/70">Só o administrador vê o histórico.</p></AdminShell>
  }

  return (
    <AdminShell title="Histórico de alterações">
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={action} onChange={(e) => { setPage(0); setAction(e.target.value) }} placeholder="Ação" className="rounded-xl border border-navy/10 px-3 py-2 text-sm" />
        <input value={entity} onChange={(e) => { setPage(0); setEntity(e.target.value) }} placeholder="Tabela" className="rounded-xl border border-navy/10 px-3 py-2 text-sm" />
      </div>
      {rows.length === 0 && <p className="text-navy/70">Nenhum registro neste filtro.</p>}
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 text-sm shadow-card">
            <p className="font-bold text-navy">{row.action} · {row.entity}</p>
            <p className="text-navy/60">{row.actor_id ?? 'sistema'} · {row.entity_id ?? '—'} · {new Date(row.created_at).toLocaleString('pt-BR')}</p>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-navy/70">{JSON.stringify({ before: row.before_state, after: row.after_state }, null, 2)}</pre>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        <button type="button" className="font-bold text-electric" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Anterior</button>
        <button type="button" className="font-bold text-electric" disabled={rows.length < PAGE} onClick={() => setPage((value) => value + 1)}>Próxima</button>
      </div>
    </AdminShell>
  )
}
