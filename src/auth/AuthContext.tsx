import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { updatePasswordErrorMessage, type RecoveryLink } from '../lib/passwordRecovery'
import { initialRecoveryLink, supabase, siteUrl } from '../lib/supabase'

export type AppRole = 'admin' | 'atendente' | 'aluno'

export type Profile = {
  id: string
  email: string | null
  full_name: string
  phone: string
  role: AppRole
  is_active: boolean
}

type AuthCtx = {
  ready: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<string | null>
  updatePassword: (password: string) => Promise<string | null>
  recovery: RecoveryLink
  clearRecovery: () => void
}

const AuthContext = createContext<AuthCtx | null>(null)

async function loadProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null
  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name, phone, role, is_active')
    .eq('id', userId)
    .maybeSingle()
  return (data as Profile | null) ?? null
}

function signUpErrorMessage(code: string | undefined) {
  if (code === 'user_already_exists' || code === 'email_exists') return 'Este e-mail já tem conta. Toque em "Já tenho conta" e entre com a sua senha.'
  if (code === 'weak_password') return 'Escolha uma senha mais forte, com pelo menos 8 letras e números.'
  if (code === 'email_address_invalid') return 'Confira o e-mail. Parece que ele não existe.'
  return 'Não foi possível criar a conta agora. Tente de novo em instantes.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [recovery, setRecovery] = useState<RecoveryLink>(initialRecoveryLink)

  useEffect(() => {
    if (!supabase) {
      setReady(true)
      return
    }
    let alive = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session)
      setProfile(data.session ? await loadProfile(data.session.user.id) : null)
      setReady(true)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery('valid')
      setSession(next)
      if (!next) {
        setProfile(null)
        return
      }
      // Ao trocar de conta, o perfil anterior não pode decidir qual área abrir.
      setProfile((current) => (current?.id === next.user.id ? current : null))
      void loadProfile(next.user.id).then((p) => {
        if (alive) setProfile(p)
      })
    })

    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthCtx>(
    () => ({
      ready,
      session,
      recovery,
      clearRecovery: () => setRecovery(null),
      user: session?.user ?? null,
      profile,
      async signIn(email, password) {
        if (!supabase) return 'O acesso está indisponível no momento. Tente de novo mais tarde.'
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return error ? 'E-mail ou senha incorretos.' : null
      },
      async signUp(email, password, fullName) {
        if (!supabase) return { error: 'O acesso está indisponível no momento. Tente de novo mais tarde.', needsConfirmation: false }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: `${siteUrl()}/entrar` },
        })
        if (error) return { error: signUpErrorMessage(error.code), needsConfirmation: false }
        return { error: null, needsConfirmation: !data.session }
      },
      async signOut() {
        await supabase?.auth.signOut()
      },
      async resetPassword(email) {
        if (!supabase) return 'O acesso está indisponível no momento. Tente de novo mais tarde.'
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${siteUrl()}/recuperar-senha`,
        })
        return error ? 'Não foi possível enviar o e-mail de recuperação.' : null
      },
      async updatePassword(password) {
        if (!supabase) return 'O acesso está indisponível no momento. Tente de novo mais tarde.'
        const { error } = await supabase.auth.updateUser({ password })
        return error ? updatePasswordErrorMessage(error.code) : null
      },
    }),
    [ready, session, profile, recovery],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}

export function isStaff(role: AppRole | undefined) {
  return role === 'admin' || role === 'atendente'
}
