import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Person = { id: string; email: string | null; full_name: string; role: string; is_active: boolean }

export function AdminTeam() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Person[]>([])
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data } = await supabase.from('profiles').select('id, email, full_name, role, is_active').order('created_at', { ascending: false })
    setRows((data ?? []) as Person[])
  }

  useEffect(() => { void load() }, [])

  if (profile?.role !== 'admin') {
    return <AdminShell title="Equipe"><p className="text-navy/70">Somente administrador altera papéis.</p></AdminShell>
  }

  const save = async (person: Person) => {
    if (!supabase) return
    const { error: rpcError } = await supabase.rpc('admin_set_profile_access', {
      p_profile_id: person.id,
      p_role: person.role,
      p_is_active: person.is_active,
    })
    if (rpcError) setError(rpcError.message)
    else {
      setError('')
      await load()
    }
  }

  return (
    <AdminShell title="Equipe">
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {rows.length === 0 && <p className="text-navy/70">Nenhum perfil encontrado.</p>}
      <ul className="grid gap-3">
        {rows.map((person) => (
          <li key={person.id} className="rounded-2xl bg-white p-4 shadow-card">
            <p className="font-bold text-navy">{person.full_name || person.email}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <select className="rounded-xl border border-navy/10 px-3 py-2 text-sm" value={person.role} onChange={(e) => setRows((prev) => prev.map((item) => item.id === person.id ? { ...item, role: e.target.value } : item))}>
                <option value="aluno">aluno</option>
                <option value="atendente">atendente</option>
                <option value="admin">admin</option>
              </select>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={person.is_active} onChange={(e) => setRows((prev) => prev.map((item) => item.id === person.id ? { ...item, is_active: e.target.checked } : item))} /> Ativo</label>
              <button type="button" className="rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => void save(person)}>Salvar</button>
            </div>
          </li>
        ))}
      </ul>
    </AdminShell>
  )
}
