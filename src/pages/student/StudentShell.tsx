import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Header'

const links = [
  { to: '/aluno', label: 'Início', end: true },
  { to: '/aluno/documentos', label: 'Documentos' },
  { to: '/aluno/simulados', label: 'Simulados' },
  { to: '/aluno/financeiro', label: 'Pagamentos' },
  { to: '/aluno/suporte', label: 'Ajuda' },
]

export function StudentShell({ title, children }: { title: string; children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const firstName = profile?.full_name.trim().split(/\s+/)[0]
  return (
    <div className="min-h-screen bg-mist">
      <header className="border-b border-navy/10 bg-white px-4 pt-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Logo light={false} />
          <button type="button" className="btn-touch rounded-xl border border-navy/15 px-4 text-sm font-semibold text-navy hover:border-electric hover:text-electric" onClick={() => void signOut()}>Sair</button>
        </div>
        <p className="mx-auto mt-4 max-w-3xl text-sm text-navy/65">Área do aluno{firstName ? ` · Olá, ${firstName}` : ''}</p>
        <nav className="mx-auto mt-1 flex max-w-3xl gap-1 overflow-x-auto" aria-label="Área do aluno">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `btn-touch flex items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${isActive ? 'border-electric text-electric' : 'border-transparent text-navy/70 hover:text-navy'}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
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
