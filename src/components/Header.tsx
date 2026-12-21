import { useEffect, useState } from 'react'
import { GraduationCap, Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSiteSettings } from '../settings/SiteSettingsContext'
import { SettingsSkeleton } from './Skeleton'

const links = [
  { href: '/#etapas', label: 'Etapas' },
  { href: '/#como-funciona', label: 'Como funciona' },
  { href: '/#faq', label: 'Dúvidas' },
  { href: '/aluno', label: 'Área do aluno' },
]

export function Logo({ light = true }: { light?: boolean }) {
  const { settings, loading } = useSiteSettings()
  if (loading) return <SettingsSkeleton />
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={settings.brand_name}>
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric">
        <GraduationCap className="h-5 w-5 text-sun" />
      </span>
      <span className={`max-w-[11.5rem] truncate font-display text-[15px] font-extrabold leading-none sm:max-w-none sm:text-[17px] ${light ? 'text-white' : 'text-navy'}`}>
        {settings.brand_name}
      </span>
    </Link>
  )
}

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors ${open || scrolled ? 'border-b border-white/10 bg-navy' : 'bg-navy/95'}`}>
      <div className="container-x flex h-[72px] items-center justify-between">
        <Logo />
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Principal">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-white/85 transition hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="grid h-12 w-12 place-items-center rounded-xl border border-white/15 text-white lg:hidden"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 top-[72px] bottom-0 z-50 overflow-y-auto bg-navy lg:hidden">
          <div className="container-x pb-6">
            <nav className="flex flex-col gap-1" aria-label="Menu móvel">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="btn-touch rounded-xl px-3 py-3 text-base font-medium text-white/90 hover:bg-white/5"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  )
}
