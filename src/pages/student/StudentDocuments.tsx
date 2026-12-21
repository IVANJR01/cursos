import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

const KINDS = [
  { id: 'rg_front', label: 'RG — frente' },
  { id: 'rg_back', label: 'RG — verso' },
  { id: 'cpf', label: 'CPF' },
  { id: 'address_proof', label: 'Comprovante de endereço' },
  { id: 'school_transcript', label: 'Histórico escolar' },
  { id: 'other', label: 'Outro' },
]
const STATUS: Record<string, string> = { pending: 'em análise', approved: 'aprovado', rejected: 'recusado' }
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

type Doc = { id: string; kind: string; status: string; rejection_reason: string; storage_path: string }

export function StudentDocuments() {
  const { profile } = useAuth()
  const [docs, setDocs] = useState<Doc[]>([])
  const [error, setError] = useState('')

  const load = async () => {
    if (!supabase || !profile) return
    const { data } = await supabase.from('student_documents').select('id, kind, status, rejection_reason, storage_path').eq('profile_id', profile.id)
    setDocs((data ?? []) as Doc[])
  }

  useEffect(() => { void load() }, [profile])

  const upload = async (kind: string, file: File | undefined) => {
    if (!supabase || !profile || !file) return
    if (!TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Envie PDF, JPG, PNG ou WEBP de até 10 MB.')
      return
    }
    const current = docs.find((doc) => doc.kind === kind)
    if (current?.status === 'approved') {
      setError('Documento aprovado não precisa de reenvio.')
      return
    }
    setError('')
    const path = `${profile.id}/${kind}-${crypto.randomUUID()}.${EXT[file.type]}`
    const uploaded = await supabase.storage.from('student-documents').upload(path, file, { contentType: file.type, upsert: false })
    if (uploaded.error) {
      setError('Não foi possível enviar o arquivo.')
      return
    }
    const saved = current
      ? await supabase.from('student_documents').update({ storage_path: path, status: 'pending' }).eq('id', current.id)
      : await supabase.from('student_documents').insert({ profile_id: profile.id, kind, storage_path: path, status: 'pending' })
    if (saved.error) {
      setError('O arquivo foi enviado, mas o registro do documento não pôde ser salvo.')
      return
    }
    await load()
  }

  const openDoc = async (path: string) => {
    if (!supabase) return
    const { data } = await supabase.storage.from('student-documents').createSignedUrl(path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <StudentShell title="Documentos">
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      <ul className="grid gap-3">
        {KINDS.map((kind) => {
          const doc = docs.find((item) => item.kind === kind.id)
          const canSend = !doc || doc.status === 'rejected' || doc.status === 'pending'
          return (
            <li key={kind.id} className="rounded-2xl bg-white p-4 shadow-card">
              <p className="font-bold text-navy">{kind.label}</p>
              <p className="text-sm text-navy/70">Status: {doc ? (STATUS[doc.status] ?? doc.status) : 'não enviado'}</p>
              {doc?.status === 'rejected' && doc.rejection_reason && <p className="text-sm text-red-600">{doc.rejection_reason}</p>}
              {doc && <button type="button" className="mt-2 text-sm font-bold text-electric" onClick={() => void openDoc(doc.storage_path)}>Ver arquivo</button>}
              {canSend && (
                <input className="mt-3 block text-sm" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => void upload(kind.id, e.target.files?.[0])} />
              )}
            </li>
          )
        })}
      </ul>
    </StudentShell>
  )
}
