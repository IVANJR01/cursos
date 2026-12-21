import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, siteUrl } from '../lib/supabase'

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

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

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (!next) {
        setProfile(null)
        return
      }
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
      user: session?.user ?? null,
      profile,
      async signIn(email, password) {
        if (!supabase) return 'Supabase ainda não foi configurado.'
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return error ? 'E-mail ou senha incorretos.' : null
      },
      async signUp(email, password, fullName) {
        if (!supabase) return { error: 'Supabase ainda não foi configurado.', needsConfirmation: false }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: `${siteUrl()}/entrar` },
        })
        if (error) return { error: error.message, needsConfirmation: false }
        return { error: null, needsConfirmation: !data.session }
      },
      async signOut() {
        await supabase?.auth.signOut()
      },
      async resetPassword(email) {
        if (!supabase) return 'Supabase ainda não foi configurado.'
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${siteUrl()}/recuperar-senha`,
        })
        return error ? 'Não foi possível enviar o e-mail de recuperação.' : null
      },
    }),
    [ready, session, profile],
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
