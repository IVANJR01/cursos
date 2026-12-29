import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isStaff, useAuth } from '../auth/AuthContext'
import { pendingEnrollmentPath } from '../lib/pendingEnrollment'
import { PublicShell } from './PublicShell'

type Area = 'aluno' | 'equipe'

const HOME: Record<Area, string> = { aluno: '/aluno', equipe: '/admin' }

/** Duas entradas separadas. Quem decide o acesso é o papel gravado no banco, não a página de entrada. */
export function SignIn({ area }: { area: Area }) {
  const { ready, session, profile, signIn, signUp, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const goNext = () => {
    const from = (location.state as { from?: string } | null)?.from
    const home = HOME[area]
    const pending = area === 'aluno' ? pendingEnrollmentPath() : null
    navigate(from === home || from?.startsWith(`${home}/`) ? from : pending ?? home, { replace: true })
  }

  if (ready && session && profile && !busy) {
    const staff = isStaff(profile.role)
    const pending = staff ? null : pendingEnrollmentPath()
    return (
      <PublicShell narrow title="Você já está conectado">
        <div className="space-y-4 rounded-3xl bg-white p-6 shadow-card">
          <p className="text-navy/80">
            Conta: <strong className="break-words">{profile.email}</strong><br />
            Tipo: <strong>{staff ? 'equipe do site' : 'aluno'}</strong>
          </p>
          <Link to={staff ? HOME.equipe : pending ?? HOME.aluno} className="btn-primary w-full">{staff ? 'Ir para o painel da equipe' : pending ? 'Continuar minha matrícula' : 'Ir para minha área'}</Link>
          <button type="button" className="btn-dark w-full" onClick={() => void signOut()}>Sair e usar outra conta</button>
        </div>
      </PublicShell>
    )
  }

  const title = area === 'equipe' ? 'Acesso da equipe' : mode === 'entrar' ? 'Entrar na área do aluno' : 'Criar conta de aluno'

  return (
    <PublicShell narrow title={title}>
      <form
        className="space-y-4 rounded-3xl bg-white p-6 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault()
          setError('')
          setInfo('')
          setBusy(true)
          if (mode === 'entrar') {
            const err = await signIn(email, password)
            if (err) setError(err)
            else goNext()
          } else {
            const result = await signUp(email, password, fullName)
            if (result.error) setError(result.error)
            else if (result.needsConfirmation) setInfo('Enviamos um link para o seu e-mail. Abra o link e depois entre. Confira também o spam. Se este e-mail já tinha conta, nenhuma conta nova foi criada: entre com a senha que você já usa.')
            else goNext()
          }
          setBusy(false)
        }}
      >
        {area === 'equipe' && <p className="text-sm text-navy/70">Entrada de quem administra o site. O acesso é liberado por um administrador, em Equipe.</p>}
        {mode === 'criar' && (
          <label className="block text-sm font-semibold text-navy">
            Nome
            <input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
          </label>
        )}
        <label className="block text-sm font-semibold text-navy">
          E-mail
          <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Senha
          <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {info && <p role="status" className="text-sm text-navy/70">{info}</p>}
        <button className="btn-primary w-full" type="submit" disabled={busy}>
          {mode === 'entrar' ? 'Entrar' : 'Criar conta de aluno'}
        </button>
      </form>
      <p className="mt-4 text-sm text-navy/70">
        {area === 'aluno' && (
          <>
            <button type="button" className="font-bold text-electric" onClick={() => setMode(mode === 'entrar' ? 'criar' : 'entrar')}>{mode === 'entrar' ? 'Criar conta' : 'Já tenho conta'}</button>
            {' · '}
          </>
        )}
        <Link to="/recuperar-senha" className="font-bold text-electric">Recuperar senha</Link>
        {' · '}
        {area === 'aluno'
          ? <Link to="/equipe" className="font-bold text-electric">Sou da equipe</Link>
          : <Link to="/entrar" className="font-bold text-electric">Sou aluno</Link>}
      </p>
    </PublicShell>
  )
}
