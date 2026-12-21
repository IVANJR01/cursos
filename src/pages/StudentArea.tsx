import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { PublicShell } from './PublicShell'

export function StudentArea() {
  const { profile, signOut } = useAuth()
  return (
    <PublicShell title="Área do aluno">
      <p className="text-navy/70">Olá, {profile?.full_name || profile?.email}. Seu papel atual é aluno.</p>
      <p className="mt-3 text-sm text-navy/60">
        O acompanhamento de aulas, documentos e provas entra na Fase 2. Esta área já exige login e bloqueia quem não é aluno.
      </p>
      <div className="mt-6 flex gap-4">
        <Link to="/cursos" className="font-bold text-electric">Ver cursos</Link>
        <button type="button" className="font-bold text-navy" onClick={() => void signOut()}>Sair</button>
      </div>
    </PublicShell>
  )
}
