import { isInstitutionalProofPath } from './institutionalProofPath'
import { supabase } from './supabase'

export type InstitutionalProof = {
  id: string
  title: string
  caption: string
  storage_path: string
  is_published: boolean
  anonymized_confirmed: boolean
  sort_order: number
}

export { isInstitutionalProofPath }

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function institutionalProofPublicUrl(storagePath: string): string | null {
  if (!supabase || !storagePath) return null
  if (!isInstitutionalProofPath(storagePath)) return null
  const { data } = supabase.storage.from('institutional-proofs').getPublicUrl(storagePath)
  return data.publicUrl || null
}

export async function listPublishedInstitutionalProofs(): Promise<InstitutionalProof[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('institutional_proofs')
    .select('id, title, caption, storage_path, is_published, anonymized_confirmed, sort_order')
    .eq('is_published', true)
    .eq('anonymized_confirmed', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) return []
  return (data ?? []) as InstitutionalProof[]
}

export async function listAdminInstitutionalProofs(): Promise<InstitutionalProof[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('institutional_proofs')
    .select('id, title, caption, storage_path, is_published, anonymized_confirmed, sort_order')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) return []
  return (data ?? []) as InstitutionalProof[]
}

export async function uploadInstitutionalProofFile(file: File): Promise<{ path: string } | { error: string }> {
  if (!supabase) return { error: 'Supabase indisponível.' }
  if (!IMAGE_TYPES.includes(file.type)) return { error: 'Envie JPG, PNG ou WEBP.' }
  if (file.size > 5 * 1024 * 1024) return { error: 'Arquivo de até 5 MB.' }
  const path = `public/${crypto.randomUUID()}.${EXT[file.type]}`
  const uploaded = await supabase.storage.from('institutional-proofs').upload(path, file, {
    contentType: file.type,
    upsert: false,
  })
  if (uploaded.error) return { error: 'Não foi possível enviar a imagem.' }
  return { path }
}
