import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const BUCKET = 'proof-photos'
const COLUMNS = 'id, storage_path, caption, consent_granted, is_published'

export type ProofPhoto = {
  id: string
  storage_path: string
  caption: string
  consent_granted: boolean
  is_published: boolean
  url: string
}

/** Lê as fotos e cria links temporários. Sem a tabela no banco, devolve erro e o site segue sem elas. */
export async function listProofPhotos(onlyPublished: boolean): Promise<{ photos: ProofPhoto[]; error: string }> {
  if (!supabase) return { photos: [], error: 'Sistema indisponível.' }
  let query = supabase.from('proof_photos').select(COLUMNS).order('created_at', { ascending: false })
  query = onlyPublished ? query.eq('is_published', true).eq('consent_granted', true).limit(12) : query
  const { data, error } = await query
  if (error) return { photos: [], error: 'Não consegui carregar as fotos.' }
  const rows = (data ?? []) as Omit<ProofPhoto, 'url'>[]
  if (rows.length === 0) return { photos: [], error: '' }
  const signed = await supabase.storage.from(BUCKET).createSignedUrls(rows.map((row) => row.storage_path), 3600)
  const urls = new Map((signed.data ?? []).map((item) => [item.path, item.signedUrl]))
  return { photos: rows.map((row) => ({ ...row, url: urls.get(row.storage_path) ?? '' })), error: signed.error ? 'Não consegui abrir as fotos.' : '' }
}

export function usePublishedProofPhotos(): ProofPhoto[] {
  const [photos, setPhotos] = useState<ProofPhoto[]>([])
  useEffect(() => {
    let alive = true
    void listProofPhotos(true).then((result) => { if (alive) setPhotos(result.photos.filter((photo) => photo.url)) })
    return () => { alive = false }
  }, [])
  return photos
}

/** Envia a foto já com as partes cobertas. Devolve o erro em português, ou ''. */
export async function addProofPhoto(image: Blob, caption: string, publish: boolean): Promise<string> {
  if (!supabase) return 'Sistema indisponível.'
  if (image.size > 5 * 1024 * 1024) return 'A foto ficou grande demais. Use uma de até 5 MB.'
  const path = `${crypto.randomUUID()}.jpg`
  const files = supabase.storage.from(BUCKET)
  const sent = await files.upload(path, image, { contentType: 'image/jpeg', upsert: false })
  if (sent.error) return 'Não consegui enviar a foto. Tente de novo.'
  const { error } = await supabase.from('proof_photos').insert({ storage_path: path, caption: caption.trim(), consent_granted: true, is_published: publish })
  if (error) {
    await files.remove([path])
    return 'Não consegui salvar a foto. Tente de novo.'
  }
  return ''
}

export async function setProofPhotoPublished(id: string, published: boolean): Promise<string> {
  if (!supabase) return 'Sistema indisponível.'
  const { error } = await supabase.from('proof_photos').update({ is_published: published }).eq('id', id)
  return error ? 'Não consegui mudar a foto. Tente de novo.' : ''
}

export async function removeProofPhoto(photo: ProofPhoto): Promise<string> {
  if (!supabase) return 'Sistema indisponível.'
  const { error } = await supabase.from('proof_photos').delete().eq('id', photo.id)
  if (error) return 'Não consegui apagar a foto. Tente de novo.'
  await supabase.storage.from(BUCKET).remove([photo.storage_path])
  return ''
}
