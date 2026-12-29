import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Header'

type AdminLink = { to: string; label: string; end?: boolean; admin?: boolean }

const groups: Array<{ label: string; links: AdminLink[] }> = [
  { label: 'Início', links: [
    { to: '/admin', label: 'Painel', end: true },
    { to: '/admin/guia', label: 'Como funciona' },
  ] },
  { label: 'Alunos', links: [
    { to: '/admin/leads', label: 'Leads' },
    { to: '/admin/matriculas', label: 'Matrículas' },
    { to: '/admin/documentos', label: 'Documentos' },
  ] },
  { label: 'Dinheiro', links: [
    { to: '/admin/financeiro', label: 'Recebimentos' },
    { to: '/admin/pagamentos', label: 'Formas de pagamento', admin: true },
    { to: '/admin/simulador', label: 'Simulador de custos' },
  ] },
  { label: 'Site', links: [
    { to: '/admin/cursos', label: 'Cursos' },
    { to: '/admin/depoimentos', label: 'Depoimentos' },
    { to: '/admin/configuracoes', label: 'Configurações', admin: true },
  ] },
  { label: 'Acessos', links: [
    { to: '/admin/equipe', label: 'Equipe', admin: true },
    { to: '/admin/auditoria', label: 'Auditoria', admin: true },
  ] },
]

const pill = 'btn-touch flex items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold'

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const { pathname } = useLocation()
  const visible = groups
    .map((group) => ({ ...group, links: group.links.filter((link) => !link.admin || profile?.role === 'admin') }))
    .filter((group) => group.links.length > 0)
  const current = visible.find((group) => group.links.some((link) => link.to === pathname)) ?? visible[0]
  return (
    <div className="min-h-screen bg-mist">
      <header className="relative overflow-hidden bg-navy px-4 pb-4 pt-4 text-white">
        <div className="absolute -top-24 left-1/2 h-56 w-[600px] -translate-x-1/2 rounded-full bg-electric/25 blur-[90px]" aria-hidden />
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Logo />
          <button type="button" className="btn-touch rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/85 hover:border-sun hover:text-sun" onClick={() => void signOut()}>Sair</button>
        </div>
        <p className="relative mx-auto mt-4 max-w-6xl text-sm text-white/75"><strong className="text-sun">Painel da equipe</strong>{profile?.email ? ` · ${profile.email}` : ''}</p>
        <nav className="relative mx-auto mt-3 flex max-w-6xl gap-2 overflow-x-auto pb-1" aria-label="Painel da equipe">
          {visible.map((group) => (
            <NavLink key={group.label} to={group.links[0].to} aria-current={undefined} className={`${pill} ${group === current ? 'bg-sun text-navy' : 'bg-white/10 text-white'}`}>
              {group.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <nav className="border-b border-navy/10 bg-white px-4" aria-label={current.label}>
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto">
          {current.links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `btn-touch flex items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${isActive ? 'border-electric text-electric' : 'border-transparent text-navy/70 hover:text-navy'}`}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-extrabold text-navy">{title}</h1>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  )
}
