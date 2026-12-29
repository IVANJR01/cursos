import { supabase } from './supabase'

/** Abre arquivo privado por link de 60 segundos. A aba abre no toque; se abrisse depois, o iPhone bloquearia. */
export async function openPrivateFile(bucket: 'student-documents' | 'payment-proofs' | 'certificates', path: string): Promise<boolean> {
  if (!supabase || !path) return false
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 60)
  if (!data?.signedUrl || !tab) {
    tab?.close()
    return false
  }
  tab.location.replace(data.signedUrl)
  return true
}
