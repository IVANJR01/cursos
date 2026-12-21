import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { isStaff, useAuth } from './AuthContext'

function Loading() {
  return <p className="p-10 text-center text-navy/60">Carregando…</p>
}

export function RequireStudent() {
  const { ready, session, profile } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!session) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  if (!profile) return <Loading />
  if (profile.is_active === false) return <Navigate to="/" replace />
  if (isStaff(profile.role)) return <Navigate to="/admin" replace />
  if (profile.role !== 'aluno') return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireStaff() {
  const { ready, session, profile } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!session) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  if (!profile) return <Loading />
  if (profile.is_active === false || !isStaff(profile.role)) return <Navigate to="/aluno" replace />
  return <Outlet />
}
