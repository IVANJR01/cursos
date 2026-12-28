import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Header'

const links = [
  { to: '/admin', label: 'Painel', end: true },
  { to: '/admin/leads', label: 'Leads' },
  { to: '/admin/matriculas', label: 'Matrículas' },
  { to: '/admin/financeiro', label: 'Financeiro' },
  { to: '/admin/pagamentos', label: 'Pagamentos', admin: true },
  { to: '/admin/documentos', label: 'Documentos' },
  { to: '/admin/cursos', label: 'Cursos' },
  { to: '/admin/depoimentos', label: 'Depoimentos' },
  { to: '/admin/configuracoes', label: 'Configurações', admin: true },
  { to: '/admin/equipe', label: 'Equipe', admin: true },
  { to: '/admin/auditoria', label: 'Auditoria', admin: true },
]

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const visible = links.filter((link) => !link.admin || profile?.role === 'admin')
  return (
    <div className="min-h-screen bg-mist">
      <header className="relative overflow-hidden bg-navy px-4 pb-4 pt-4 text-white">
        <div className="absolute -top-24 left-1/2 h-56 w-[600px] -translate-x-1/2 rounded-full bg-electric/25 blur-[90px]" aria-hidden />
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Logo />
          <button type="button" className="btn-touch rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/85 hover:border-sun hover:text-sun" onClick={() => void signOut()}>Sair</button>
        </div>
        <nav className="relative mx-auto mt-5 flex max-w-6xl gap-2 overflow-x-auto pb-1" aria-label="Painel administrativo">
          {visible.map((link) => (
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
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-extrabold text-navy">{title}</h1>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  )
}
