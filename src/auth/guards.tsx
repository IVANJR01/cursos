import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { PublicShell } from '../pages/PublicShell'
import { isStaff, useAuth } from './AuthContext'

function Loading() {
  return <p className="p-10 text-center text-navy/60">Carregando…</p>
}

/** A equipe não é aluno. Em vez de abrir o painel sem aviso, a página explica qual conta está em uso. */
function StaffAccountNotice({ email }: { email: string | null }) {
  const { signOut } = useAuth()
  return (
    <PublicShell narrow title="Esta conta é da equipe">
      <div className="space-y-4 rounded-3xl bg-white p-6 shadow-card">
        <p className="text-navy/80">Você está conectado como <strong className="break-words">{email ?? 'equipe'}</strong>, que administra o site. A área do aluno só abre com uma conta de aluno.</p>
        <Link to="/admin" className="btn-primary w-full">Ir para o painel da equipe</Link>
        <button type="button" className="btn-dark w-full" onClick={() => void signOut()}>Sair e entrar como aluno</button>
        <p className="text-sm text-navy/65">Para testar como aluno, crie a conta com um e-mail diferente do e-mail da equipe.</p>
      </div>
    </PublicShell>
  )
}

export function RequireStudent() {
  const { ready, session, profile } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!session) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  if (!profile) return <Loading />
  if (profile.is_active === false) return <Navigate to="/" replace />
  if (isStaff(profile.role)) return <StaffAccountNotice email={profile.email} />
  if (profile.role !== 'aluno') return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireStaff() {
  const { ready, session, profile } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!session) return <Navigate to="/equipe" replace state={{ from: location.pathname }} />
  if (!profile) return <Loading />
  if (profile.is_active === false || !isStaff(profile.role)) return <Navigate to="/aluno" replace />
  return <Outlet />
}
