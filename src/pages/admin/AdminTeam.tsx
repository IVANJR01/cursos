import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Card, Notice, outline, Pill, solid } from './ui'

type Person = { id: string; email: string | null; full_name: string; role: string; is_active: boolean }

const ROLES: Record<string, string> = {
  atendente: 'Atendente: cuida de contatos, alunos e pagamentos',
  admin: 'Administrador: faz tudo, inclusive preço e acessos',
}

export function AdminTeam() {
  const { profile } = useAuth()
  const admin = profile?.role === 'admin'
  const [rows, setRows] = useState<Person[] | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('atendente')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    if (!supabase) return
    const { data, error: loadError } = await supabase.from('profiles').select('id, email, full_name, role, is_active').in('role', ['admin', 'atendente']).order('created_at')
    if (loadError) setError('Não consegui carregar a equipe. Atualize a página.')
    else setRows((data ?? []) as Person[])
  }

  useEffect(() => { if (admin) void load() }, [admin])

  if (!admin) {
    return <AdminShell title="Equipe"><p className="text-navy/75">Só o administrador muda os acessos.</p></AdminShell>
  }

  const setAccess = async (person: Person, nextRole: string, active: boolean, done: string) => {
    if (!supabase) return
    const { error: rpcError } = await supabase.rpc('admin_set_profile_access', { p_profile_id: person.id, p_role: nextRole, p_is_active: active })
    setError(rpcError?.message ?? '')
    setMessage(rpcError ? '' : done)
    await load()
  }

  const add = async () => {
    if (!supabase || !email.trim()) return
    setMessage('')
    const { data } = await supabase.from('profiles').select('id, email, full_name, role, is_active').eq('email', email.trim().toLowerCase()).limit(1)
    const person = (data ?? [])[0] as Person | undefined
    if (!person) {
      setError('Não existe conta com esse e-mail. Peça para a pessoa criar a conta em "Entrar" no site e tente de novo.')
      return
    }
    await setAccess(person, role, true, `${person.full_name || person.email} agora faz parte da equipe.`)
    setEmail('')
  }

  return (
    <AdminShell title="Equipe">
      <Notice error={error} message={message} />
      <div className="grid gap-5">
        <Card title="Quem acessa o painel">
          <ul className="mt-2 divide-y divide-navy/10">
            {(rows ?? []).map((person) => {
              const me = person.id === profile?.id
              return (
                <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="break-words font-bold text-navy">{person.full_name || person.email}{me ? ' (você)' : ''}</p>
                    <p className="break-words text-sm text-navy/75">{person.email}</p>
                    {!person.is_active && <Pill tone="bad">Acesso bloqueado</Pill>}
                  </div>
                  {me ? <Pill tone="idle">Administrador</Pill> : (
                    <div className="flex flex-wrap gap-2">
                      <select aria-label={`Acesso de ${person.full_name || person.email}`} className="min-h-[44px] rounded-xl border border-navy/20 bg-white px-3 text-sm font-semibold" value={person.role} onChange={(event) => void setAccess(person, event.target.value, person.is_active, 'Acesso alterado.')}>
                        <option value="atendente">Atendente</option>
                        <option value="admin">Administrador</option>
                      </select>
                      <button type="button" className={outline} onClick={() => void setAccess(person, person.role, !person.is_active, person.is_active ? 'Acesso bloqueado.' : 'Acesso liberado.')}>{person.is_active ? 'Bloquear' : 'Desbloquear'}</button>
                      <button type="button" className={outline} onClick={() => void setAccess(person, 'aluno', person.is_active, 'A pessoa saiu da equipe. A conta continua como aluno.')}>Tirar da equipe</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
        <Card title="Colocar alguém na equipe">
          <p className="mt-1 text-sm text-navy/75">A pessoa primeiro cria uma conta comum no site. Depois você digita o e-mail dela aqui.</p>
          <form className="mt-3 grid gap-3" onSubmit={(event) => { event.preventDefault(); void add() }}>
            <label className="text-sm font-semibold text-navy">E-mail da pessoa
              <input type="email" required className="field" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="text-sm font-semibold text-navy">O que ela pode fazer
              <select className="field" value={role} onChange={(event) => setRole(event.target.value)}>
                {Object.entries(ROLES).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
              </select>
            </label>
            <button type="submit" className={`${solid} sm:justify-self-start`}>Dar acesso</button>
          </form>
        </Card>
      </div>
    </AdminShell>
  )
}
