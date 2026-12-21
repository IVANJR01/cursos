import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CookieBanner } from '../components/Overlays'
import { useSiteSettings } from '../settings/SiteSettingsContext'

export function PublicShell({ title, children }: { title: string; children: ReactNode }) {
  const { settings } = useSiteSettings()
  const [cookies, setCookies] = useState(false)
  return (
    <div className="min-h-screen bg-mist">
      <header className="border-b border-navy/10 bg-navy px-4 py-4 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link to="/" className="font-extrabold">{settings.brand_name}</Link>
          <Link to="/entrar" className="text-sm text-white/80">Entrar</Link>
        </div>
      </header>
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold text-navy">{title}</h1>
        <div className="mt-6">{children}</div>
      </main>
      <footer className="border-t border-navy/10 px-4 py-6 text-sm text-navy/70">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-4">
          <Link to="/cursos" className="font-semibold text-navy">Cursos</Link>
          <Link to="/termos">Termos</Link>
          <Link to="/privacidade">Privacidade</Link>
          <button type="button" onClick={() => setCookies(true)}>Preferências de cookies</button>
        </div>
      </footer>
    </div>
  )
}
