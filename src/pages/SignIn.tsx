import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isStaff, useAuth } from '../auth/AuthContext'
import { PublicShell } from './PublicShell'

export function SignIn() {
  const { signIn, signUp, profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const goNext = () => {
    const from = (location.state as { from?: string } | null)?.from
    if (from) navigate(from, { replace: true })
    else if (isStaff(profile?.role)) navigate('/admin', { replace: true })
    else navigate('/aluno', { replace: true })
  }

  return (
    <PublicShell title={mode === 'entrar' ? 'Entrar' : 'Criar conta'}>
      <form
        className="space-y-4 rounded-3xl bg-white p-6 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault()
          setError('')
          setInfo('')
          if (mode === 'entrar') {
            const err = await signIn(email, password)
            if (err) setError(err)
            else goNext()
            return
          }
          const result = await signUp(email, password, fullName)
          if (result.error) setError(result.error)
          else if (result.needsConfirmation) setInfo('Conta criada. Confirme o e-mail e depois entre. Se a confirmação estiver desligada, você já pode entrar.')
          else goNext()
        }}
      >
        {mode === 'criar' && (
          <label className="block text-sm font-semibold text-navy">
            Nome
            <input className="mt-1 w-full rounded-2xl border border-navy/10 px-4 py-3" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </label>
        )}
        <label className="block text-sm font-semibold text-navy">
          E-mail
          <input type="email" className="mt-1 w-full rounded-2xl border border-navy/10 px-4 py-3" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Senha
          <input type="password" className="mt-1 w-full rounded-2xl border border-navy/10 px-4 py-3" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-navy/70">{info}</p>}
        <button className="w-full rounded-2xl bg-navy py-3 font-bold text-white" type="submit">
          {mode === 'entrar' ? 'Entrar' : 'Criar conta de aluno'}
        </button>
      </form>
      <p className="mt-4 text-sm text-navy/70">
        {mode === 'entrar' ? (
          <button type="button" className="font-bold text-electric" onClick={() => setMode('criar')}>Criar conta</button>
        ) : (
          <button type="button" className="font-bold text-electric" onClick={() => setMode('entrar')}>Já tenho conta</button>
        )}
        {' · '}
        <Link to="/recuperar-senha" className="font-bold text-electric">Recuperar senha</Link>
      </p>
    </PublicShell>
  )
}
