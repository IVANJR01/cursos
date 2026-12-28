import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Header'

const links = [
  { to: '/aluno', label: 'Início', end: true },
  { to: '/aluno/documentos', label: 'Documentos' },
  { to: '/aluno/simulados', label: 'Simulados' },
  { to: '/aluno/prova', label: 'Prova' },
  { to: '/aluno/certificado', label: 'Certificado' },
  { to: '/aluno/financeiro', label: 'Financeiro' },
  { to: '/aluno/suporte', label: 'Suporte' },
]

export function StudentShell({ title, children }: { title: string; children: ReactNode }) {
  const { signOut } = useAuth()
  return (
    <div className="min-h-screen bg-mist">
      <header className="relative overflow-hidden bg-navy px-4 pb-4 pt-4 text-white">
        <div className="absolute -top-24 left-1/2 h-56 w-[600px] -translate-x-1/2 rounded-full bg-electric/25 blur-[90px]" aria-hidden />
        <div className="relative mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Logo />
          <button type="button" className="btn-touch rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/85 hover:border-sun hover:text-sun" onClick={() => void signOut()}>Sair</button>
        </div>
        <nav className="relative mx-auto mt-5 flex max-w-5xl gap-2 overflow-x-auto pb-1" aria-label="Área do aluno">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold ${isActive ? 'bg-sun text-navy' : 'bg-white/10 text-white'}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl font-extrabold text-navy">{title}</h1>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  )
}

export const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: 'Aguardando pagamento',
  active: 'Matrícula ativa',
  docs_pending: 'Documentos pendentes',
  docs_review: 'Documentos em análise',
  exam_ready: 'Prova liberada',
  completed: 'Concluída',
  cancelled: 'Cancelada',
}
