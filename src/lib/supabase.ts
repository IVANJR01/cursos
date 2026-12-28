import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readRecoveryLink, type RecoveryLink } from './passwordRecovery'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

export const supabaseConfigured = Boolean(url && anonKey)

/** Precisa ser lido antes do createClient, que apaga o token do endereço. */
export const initialRecoveryLink: RecoveryLink =
  typeof window === 'undefined' ? null : readRecoveryLink(window.location.hash, window.location.pathname)

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function siteUrl(): string {
  const fromEnv = import.meta.env.VITE_SITE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return ''
}
