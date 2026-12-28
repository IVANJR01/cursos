import { Link } from 'react-router-dom'
import { PublicShell } from './PublicShell'

export function NotFound() {
  return (
    <PublicShell title="Página não encontrada">
      <div className="rounded-3xl bg-white p-6 shadow-card">
        <p className="text-navy/70">Este endereço não existe ou foi movido.</p>
        <Link to="/" className="btn-primary mt-5">Voltar ao início</Link>
      </div>
    </PublicShell>
  )
}
