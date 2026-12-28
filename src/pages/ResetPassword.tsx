import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isStaff, useAuth } from '../auth/AuthContext'
import { MIN_PASSWORD_LENGTH, newPasswordError } from '../lib/passwordRecovery'
import { PublicShell } from './PublicShell'

const field = 'mt-1 w-full rounded-2xl border border-navy/10 px-4 py-3'
const button = 'w-full rounded-2xl bg-navy py-3 font-bold text-white disabled:opacity-60'

function RequestLink({ expired }: { expired: boolean }) {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <PublicShell title="Recuperar senha">
      {expired && (
        <p role="alert" className="mb-4 rounded-2xl bg-sun/20 p-4 text-sm text-navy">
          Este link venceu ou já foi usado. Peça um novo abaixo.
        </p>
      )}
      <form
        className="space-y-4 rounded-3xl bg-white p-6 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError('')
          setMessage('')
          const err = await resetPassword(email)
          setBusy(false)
          if (err) setError(err)
          else setMessage('Se este e-mail tiver cadastro, você vai receber um link para criar a nova senha. Confira também o spam.')
        }}
      >
        <label className="block text-sm font-semibold text-navy">
          E-mail
          <input type="email" autoComplete="email" required className={field} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button className={button} type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {message && <p role="status" className="text-sm text-navy/70">{message}</p>}
      </form>
    </PublicShell>
  )
}

function NewPassword({ onSaved }: { onSaved: () => void }) {
  const { updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <PublicShell title="Criar nova senha">
      <form
        className="space-y-4 rounded-3xl bg-white p-6 shadow-card"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault()
          const invalid = newPasswordError(password, confirmation)
          setError(invalid ?? '')
          if (invalid) return
          setBusy(true)
          const err = await updatePassword(password)
          setBusy(false)
          if (err) setError(err)
          else onSaved()
        }}
      >
        <label className="block text-sm font-semibold text-navy">
          Nova senha
          <input type="password" autoComplete="new-password" required className={field} aria-describedby="senha-ajuda" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p id="senha-ajuda" className="text-sm text-navy/70">Use pelo menos {MIN_PASSWORD_LENGTH} caracteres.</p>
        <label className="block text-sm font-semibold text-navy">
          Repita a nova senha
          <input type="password" autoComplete="new-password" required className={field} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className={button} type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </PublicShell>
  )
}

export function ResetPassword() {
  const { ready, session, profile, recovery, clearRecovery } = useAuth()
  const [saved, setSaved] = useState(false)

  if (saved) {
    return (
      <PublicShell title="Senha alterada">
        <div role="status" className="rounded-3xl bg-white p-6 shadow-card">
          <p className="text-navy/80">Sua nova senha já está valendo.</p>
          <Link to={isStaff(profile?.role) ? '/admin' : '/aluno'} className="mt-4 inline-block font-bold text-electric">Entrar na minha área</Link>
        </div>
      </PublicShell>
    )
  }
  if (recovery === 'valid' && !ready) return <PublicShell title="Criar nova senha"><p>Carregando…</p></PublicShell>
  if (recovery === 'valid' && session) {
    return <NewPassword onSaved={() => { clearRecovery(); setSaved(true) }} />
  }
  return <RequestLink expired={recovery !== null} />
}
