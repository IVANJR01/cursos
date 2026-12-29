import { useEffect, useRef, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Header'

type AdminLink = { to: string; label: string; admin?: boolean }

const areas: Array<{ label: string; links: AdminLink[] }> = [
  { label: 'Hoje', links: [{ to: '/admin', label: 'Hoje' }] },
  { label: 'Contatos', links: [{ to: '/admin/leads', label: 'Contatos' }] },
  { label: 'Alunos', links: [{ to: '/admin/matriculas', label: 'Alunos' }] },
  { label: 'Dinheiro', links: [
    { to: '/admin/financeiro', label: 'Pagamentos' },
    { to: '/admin/pagamentos', label: 'Como recebo', admin: true },
    { to: '/admin/simulador', label: 'Simulador' },
  ] },
  { label: 'Ajustes', links: [
    { to: '/admin/cursos', label: 'Cursos e preço' },
    { to: '/admin/configuracoes', label: 'Dados do site', admin: true },
    { to: '/admin/depoimentos', label: 'Provas sociais' },
    { to: '/admin/equipe', label: 'Equipe', admin: true },
    { to: '/admin/guia', label: 'Ajuda' },
  ] },
]

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const { pathname } = useLocation()
  const visible = areas.map((area) => ({ ...area, links: area.links.filter((link) => !link.admin || profile?.role === 'admin') }))
  // Telas sem item no menu (histórico de alterações) pertencem a Ajustes.
  const current = visible.find((area) => area.links.some((link) => link.to === pathname)) ?? visible[visible.length - 1]
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // No celular a aba aberta pode estar fora da faixa visível.
    const active = tabs.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (tabs.current && active) tabs.current.scrollLeft = active.offsetLeft - (tabs.current.clientWidth - active.clientWidth) / 2
  }, [pathname])
  return (
    <div className="min-h-screen bg-mist">
      <header className="bg-navy px-3 pb-3 pt-4 text-white sm:px-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Logo />
          <button type="button" className="btn-touch rounded-xl border border-white/20 px-4 text-sm font-semibold text-white hover:border-sun hover:text-sun" onClick={() => void signOut()}>Sair</button>
        </div>
        <p className="mx-auto mt-3 max-w-5xl text-sm text-white/75"><strong className="text-sun">Painel da equipe</strong>{profile?.full_name || profile?.email ? ` · ${profile.full_name || profile.email}` : ''}</p>
        <nav className="mx-auto mt-3 grid max-w-5xl grid-cols-5 gap-1 sm:flex sm:gap-2" aria-label="Painel da equipe">
          {visible.map((area) => (
            <Link key={area.label} to={area.links[0].to} aria-current={area === current ? 'true' : undefined} className={`btn-touch flex items-center justify-center rounded-xl px-1 text-[13px] font-bold sm:px-5 sm:text-sm ${area === current ? 'bg-sun text-navy' : 'text-white hover:bg-white/10'}`}>
              {area.label}
            </Link>
          ))}
        </nav>
      </header>
      {current.links.length > 1 && (
        <nav className="border-b border-navy/10 bg-white px-3 sm:px-4" aria-label={current.label}>
          <div ref={tabs} className="relative mx-auto flex max-w-5xl gap-1 overflow-x-auto">
            {current.links.map((link) => (
              <NavLink key={link.to} to={link.to} className={({ isActive }) => `btn-touch flex items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${isActive ? 'border-electric text-electric' : 'border-transparent text-navy/75 hover:text-navy'}`}>
                {link.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        <h1 className="!text-3xl font-extrabold text-navy">{title}</h1>
        <div className="mt-5">{children}</div>
      </main>
    </div>
  )
}
