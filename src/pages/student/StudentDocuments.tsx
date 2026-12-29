import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { supabase } from '../../lib/supabase'
import { StudentShell } from './StudentShell'

const KINDS = [
  { id: 'rg_front', label: 'RG (frente)', required: true },
  { id: 'rg_back', label: 'RG (verso)', required: true },
  { id: 'cpf', label: 'CPF', required: true },
  { id: 'address_proof', label: 'Comprovante de endereço', required: true },
  { id: 'school_transcript', label: 'Histórico escolar', required: false },
]
const STATUS: Record<string, string> = { pending: 'Em análise', approved: 'Aprovado', rejected: 'Recusado' }
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

type Doc = { id: string; kind: string; status: string; rejection_reason: string; storage_path: string }

export function StudentDocuments() {
  const { profile } = useAuth()
  const [docs, setDocs] = useState<Doc[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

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

  const required = KINDS.filter((kind) => kind.required)
  const sent = required.filter((kind) => docs.some((doc) => doc.kind === kind.id && doc.status !== 'rejected')).length

  return (
    <StudentShell title="Documentos">
      {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
      <p className="mb-4 text-sm text-navy/75"><strong className="text-navy">{sent} de {required.length}</strong> documentos obrigatórios enviados. Foto ou PDF de até 10 MB.</p>
      <ul className="grid grid-cols-2 gap-3">
        {KINDS.map((kind) => {
          const doc = docs.find((item) => item.kind === kind.id)
          const canSend = !doc || doc.status === 'rejected' || doc.status === 'pending'
          return (
            <li key={kind.id} className={`flex flex-col rounded-2xl bg-white p-4 shadow-card ${kind.required ? '' : 'col-span-2'}`}>
              <span className={`self-start rounded-full px-2 py-0.5 text-xs font-bold ${kind.required ? 'bg-navy text-white' : 'bg-navy/10 text-navy/75'}`}>{kind.required ? 'Obrigatório' : 'Opcional'}</span>
              <p className="mt-2 font-bold text-navy">{kind.label}</p>
              {!kind.required && <p className="text-sm text-navy/70">Envie se você tiver.</p>}
              <p className="text-sm text-navy/70">{doc ? (STATUS[doc.status] ?? doc.status) : 'Não enviado'}</p>
              {doc?.status === 'rejected' && doc.rejection_reason && <p className="text-sm text-red-600">{doc.rejection_reason}</p>}
              {doc && <button type="button" className="mt-2 self-start text-sm font-bold text-electric" onClick={() => void openDoc(doc.storage_path)}>Ver arquivo</button>}
              {canSend && (
                <div className="mt-auto pt-3">
                  <label className="btn-touch flex cursor-pointer items-center justify-center rounded-xl border-2 border-electric px-3 text-center text-sm font-bold text-electric focus-within:ring-2 focus-within:ring-electric focus-within:ring-offset-2 hover:bg-electric hover:text-white">
                    {busy === kind.id ? 'Enviando…' : doc ? 'Trocar arquivo' : 'Enviar arquivo'}
                    <input
                      className="sr-only"
                      type="file"
                      aria-label={`${doc ? 'Trocar' : 'Enviar'} ${kind.label}, ${kind.required ? 'obrigatório' : 'opcional'}`}
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      disabled={busy !== ''}
                      onChange={(e) => {
                        const input = e.target
                        setBusy(kind.id)
                        void upload(kind.id, input.files?.[0]).finally(() => { setBusy(''); input.value = '' })
                      }}
                    />
                  </label>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </StudentShell>
  )
}
