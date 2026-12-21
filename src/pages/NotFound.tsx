import { Link } from 'react-router-dom'
import { PublicShell } from './PublicShell'

export function NotFound() {
  return (
    <PublicShell title="Página não encontrada">
      <p className="text-navy/70">Este endereço não existe ou foi movido.</p>
      <Link to="/" className="mt-4 inline-block font-bold text-electric">Voltar ao início</Link>
    </PublicShell>
  )
}
