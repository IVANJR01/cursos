import { useState, type ReactNode } from 'react'
import { UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/Header'
import { CookieBanner } from '../components/Overlays'

export function PublicShell({ title, children, narrow = false }: { title: string; children: ReactNode; narrow?: boolean }) {
  const [cookies, setCookies] = useState(false)
  const width = narrow ? 'max-w-lg' : 'max-w-4xl'
  return (
    <div className="flex min-h-screen flex-col bg-mist">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy">
        <div className="container-x flex h-[72px] items-center justify-between gap-3">
          <Logo />
          <Link to="/entrar" className="btn-touch flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white">
            <UserRound className="h-4 w-4 text-sun" aria-hidden /> <span className="sm:hidden">Entrar</span><span className="hidden sm:inline">Área do aluno</span>
          </Link>
        </div>
      </header>
      <div className="relative overflow-hidden bg-navy pb-20 pt-10 sm:pb-24 sm:pt-14">
        <div className="absolute inset-0 grid-bg" aria-hidden />
        <div className="absolute -top-24 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full bg-electric/30 blur-[100px]" aria-hidden />
        <div className={`relative mx-auto w-full px-4 sm:px-6 ${width}`}>
          <h1 className="font-extrabold text-white">{title}</h1>
        </div>
      </div>
      <main className={`relative mx-auto -mt-12 w-full flex-1 px-4 pb-14 sm:-mt-14 sm:px-6 ${width}`}>{children}</main>
      <footer className="bg-navy px-4 py-6 text-sm text-white/75">
        <div className="container-x flex flex-wrap gap-x-5 gap-y-3">
          <Link to="/cursos" className="font-semibold text-white">Cursos</Link>
          <Link to="/termos" className="hover:text-white">Termos</Link>
          <Link to="/privacidade" className="hover:text-white">Privacidade</Link>
          <button type="button" className="hover:text-white" onClick={() => setCookies(true)}>Preferências de cookies</button>
        </div>
      </footer>
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} />
    </div>
  )
}
