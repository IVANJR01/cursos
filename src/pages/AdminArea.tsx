import { useAuth } from '../auth/AuthContext'
import { PublicShell } from './PublicShell'

export function AdminArea() {
  const { profile, signOut } = useAuth()
  return (
    <PublicShell title="Painel">
      <p className="text-navy/70">
        Acesso liberado para {profile?.email} com papel {profile?.role}.
      </p>
      <p className="mt-3 text-sm text-navy/60">
        A gestão de leads, matrículas e pagamentos entra na Fase 2. Um aluno comum não chega a esta rota.
      </p>
      <button type="button" className="mt-6 font-bold text-navy" onClick={() => void signOut()}>Sair</button>
    </PublicShell>
  )
}
