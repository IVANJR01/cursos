import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { PublicShell } from './PublicShell'

export function ResetPassword() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  return (
    <PublicShell title="Recuperar senha">
      <form
        className="space-y-4 rounded-3xl bg-white p-6 shadow-card"
        onSubmit={async (e) => {
          e.preventDefault()
          const err = await resetPassword(email)
          setMessage(err ?? 'Se o e-mail existir, você receberá o link de recuperação.')
        }}
      >
        <label className="block text-sm font-semibold text-navy">
          E-mail
          <input type="email" required className="mt-1 w-full rounded-2xl border border-navy/10 px-4 py-3" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button className="w-full rounded-2xl bg-navy py-3 font-bold text-white" type="submit">Enviar link</button>
        {message && <p className="text-sm text-navy/70">{message}</p>}
      </form>
    </PublicShell>
  )
}
