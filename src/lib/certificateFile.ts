import { supabase } from './supabase'

const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Envia o arquivo que a instituição emitiu e o liga à matrícula. Devolve o erro em português, ou ''. */
export async function attachCertificate(profileId: string, enrollmentId: string, file: File, confirmed: boolean): Promise<string> {
  if (!supabase) return 'Sistema indisponível.'
  if (!EXT[file.type] || file.size > 10 * 1024 * 1024) return 'Envie PDF, JPG, PNG ou WEBP de até 10 MB.'
  const files = supabase.storage.from('certificates')
  const path = `${profileId}/${enrollmentId}/${crypto.randomUUID()}.${EXT[file.type]}`
  const sent = await files.upload(path, file, { contentType: file.type, upsert: false })
  if (sent.error) return 'Não consegui enviar o arquivo. Tente de novo.'
  const { data, error } = await supabase.rpc('admin_attach_certificate', { p_enrollment_id: enrollmentId, p_storage_path: path, p_confirmed: confirmed })
  if (error) {
    await files.remove([path])
    return error.message
  }
  const previous = (data as { previous_path?: string | null } | null)?.previous_path
  if (previous) await files.remove([previous])
  return ''
}

export async function removeCertificate(enrollmentId: string): Promise<string> {
  if (!supabase) return 'Sistema indisponível.'
  const { data, error } = await supabase.rpc('admin_remove_certificate', { p_enrollment_id: enrollmentId })
  if (error) return error.message
  const previous = (data as { previous_path?: string | null } | null)?.previous_path
  if (previous) await supabase.storage.from('certificates').remove([previous])
  return ''
}
