import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  institutionalProofPublicUrl,
  listAdminInstitutionalProofs,
  uploadInstitutionalProofFile,
  type InstitutionalProof,
} from '../../lib/institutionalProofs'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'

type Settings = {
  site_name: string
  site_url: string
  whatsapp_number: string
  whatsapp_default_message: string
  certifying_institution_name: string
  certifying_institution_cnpj: string
  authorization_act: string
  authorization_modality: string
  authorization_consult_url: string
  certificate_consult_url: string
  transparency_intro: string
  pix_key: string
  pix_recipient_name: string
  default_exam_url: string
  ga4_id: string
  meta_pixel_id: string
  cookie_banner_enabled: boolean
  cookie_banner_text: string
  presell_copy: Record<string, string>
  mercadopago_ready: boolean
}

const empty: Settings = {
  site_name: '', site_url: '', whatsapp_number: '', whatsapp_default_message: '',
  certifying_institution_name: '', certifying_institution_cnpj: '', authorization_act: '', authorization_modality: '',
  authorization_consult_url: '', certificate_consult_url: '', transparency_intro: '',
  pix_key: '', pix_recipient_name: '', default_exam_url: '', ga4_id: '', meta_pixel_id: '',
  cookie_banner_enabled: true, cookie_banner_text: '', presell_copy: {}, mercadopago_ready: false,
}

export function AdminSettings() {
  const { profile } = useAuth()
  const [form, setForm] = useState<Settings>(empty)
  const [copy, setCopy] = useState('{}')
  const [message, setMessage] = useState('')
  const [proofs, setProofs] = useState<InstitutionalProof[]>([])
  const [proofTitle, setProofTitle] = useState('')
  const [proofCaption, setProofCaption] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofAnon, setProofAnon] = useState(false)
  const [proofPublish, setProofPublish] = useState(false)
  const [proofMessage, setProofMessage] = useState('')

  const loadProofs = async () => {
    setProofs(await listAdminInstitutionalProofs())
  }

  useEffect(() => {
    if (!supabase || profile?.role !== 'admin') return
    void supabase.rpc('admin_get_settings').then(({ data }) => {
      if (!data) return
      const next = { ...empty, ...(data as Settings) }
      setForm(next)
      setCopy(JSON.stringify(next.presell_copy ?? {}, null, 2))
    })
    void loadProofs()
  }, [profile])

  if (profile?.role !== 'admin') {
    return <AdminShell title="Configurações"><p className="text-navy/70">Somente administrador altera as configurações.</p></AdminShell>
  }

  const missing = [
    !form.whatsapp_number.trim() && 'WhatsApp',
    !form.certifying_institution_name.trim() && 'instituição certificadora',
    !form.pix_key.trim() && 'chave Pix',
  ].filter(Boolean)

  const save = async () => {
    if (!supabase) return
    let presell: Record<string, string> = {}
    try {
      presell = JSON.parse(copy) as Record<string, string>
    } catch {
      setMessage('O texto da presell precisa ser um JSON válido.')
      return
    }
    const { error } = await supabase.rpc('admin_save_settings', { p_settings: { ...form, presell_copy: presell } })
    setMessage(error ? error.message : 'Configurações salvas.')
  }

  const field = (key: keyof Settings, label: string, hint?: string) => (
    <label className="block text-sm font-semibold text-navy">{label}
      <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={String(form[key] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      {hint && <span className="mt-1 block text-xs font-normal text-navy/55">{hint}</span>}
    </label>
  )

  const uploadProof = async () => {
    if (!supabase || !proofFile) {
      setProofMessage('Selecione uma imagem anonimizada.')
      return
    }
    if (!proofAnon) {
      setProofMessage('Confirme que a imagem foi anonimizada antes de enviar.')
      return
    }
    const uploaded = await uploadInstitutionalProofFile(proofFile)
    if ('error' in uploaded) {
      setProofMessage(uploaded.error)
      return
    }
    const { error } = await supabase.rpc('admin_register_institutional_proof', {
      p_title: proofTitle,
      p_caption: proofCaption,
      p_storage_path: uploaded.path,
      p_anonymized_confirmed: true,
      p_publish: proofPublish,
      p_sort_order: proofs.length,
    })
    if (error) {
      setProofMessage(error.message)
      return
    }
    setProofTitle('')
    setProofCaption('')
    setProofFile(null)
    setProofAnon(false)
    setProofPublish(false)
    setProofMessage('Comprovante enviado.')
    await loadProofs()
  }

  const toggleProof = async (proof: InstitutionalProof, publish: boolean) => {
    if (!supabase) return
    const { error } = await supabase.rpc('admin_set_institutional_proof', {
      p_id: proof.id,
      p_is_published: publish,
      p_anonymized_confirmed: proof.anonymized_confirmed,
    })
    setProofMessage(error ? error.message : publish ? 'Comprovante publicado.' : 'Comprovante ocultado.')
    await loadProofs()
  }

  const removeProof = async (proof: InstitutionalProof) => {
    if (!supabase) return
    const { data, error } = await supabase.rpc('admin_delete_institutional_proof', { p_id: proof.id })
    if (error) {
      setProofMessage(error.message)
      return
    }
    const path = String((data as { storage_path?: string } | null)?.storage_path ?? proof.storage_path)
    if (path) await supabase.storage.from('institutional-proofs').remove([path])
    setProofMessage('Comprovante removido.')
    await loadProofs()
  }

  return (
    <AdminShell title="Configurações">
      {missing.length > 0 && <p className="mb-4 rounded-2xl bg-sun/30 p-3 text-sm text-navy">Campos obrigatórios em branco: {missing.join(', ')}.</p>}
      <p className="mb-4 text-sm text-navy/70">
        Formas de pagamento do checkout:{' '}
        <Link to="/admin/pagamentos" className="font-bold text-electric">abrir Formas de pagamento</Link>
        . Pix e Mercado Pago desta tela continuam como reserva enquanto a lista nova estiver vazia.
      </p>

      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-extrabold text-navy">Site e atendimento</h2>
        {field('site_name', 'Nome do site')}
        {field('site_url', 'URL do site')}
        {field('whatsapp_number', 'WhatsApp')}
        {field('whatsapp_default_message', 'Mensagem padrão do WhatsApp')}
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-extrabold text-navy">Credenciamento e Transparência</h2>
        <p className="text-sm text-navy/65">
          Preencha só dados públicos e verdadeiros. A home só mostra este bloco quando razão social, CNPJ, modalidade e ato estiverem preenchidos.
        </p>
        {field('certifying_institution_name', 'Razão social da instituição certificadora')}
        {field('certifying_institution_cnpj', 'CNPJ da certificadora')}
        {field('authorization_modality', 'Modalidade')}
        {field('authorization_act', 'Ato / portaria ou referência pública')}
        {field('authorization_consult_url', 'Link público para consultar a autorização', 'Somente https://')}
        {field('certificate_consult_url', 'Link público para consultar o certificado', 'Somente https://')}
        <label className="block text-sm font-semibold text-navy">Texto curto da seção na home
          <textarea
            className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal"
            rows={3}
            value={form.transparency_intro}
            onChange={(e) => setForm({ ...form, transparency_intro: e.target.value })}
            placeholder="Ex.: Dados cadastrados da instituição certificadora autorizada. Confira sempre nos canais oficiais."
          />
        </label>
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-extrabold text-navy">Comprovantes institucionais anonimizados</h2>
        <p className="rounded-2xl border border-sun/40 bg-sun/20 p-3 text-sm text-navy">
          Envie apenas imagens já borradas ou tratadas. É proibido publicar CPF, RG, telefone, e-mail, endereço, dados bancários ou nome completo de aluno. Prints crus de WhatsApp com dados pessoais não entram na home.
        </p>
        <label className="block text-sm font-semibold text-navy">Título público
          <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={proofTitle} onChange={(e) => setProofTitle(e.target.value)} placeholder="Ex.: Modelo de certificado (anonimizado)" />
        </label>
        <label className="block text-sm font-semibold text-navy">Legenda
          <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={proofCaption} onChange={(e) => setProofCaption(e.target.value)} placeholder="Opcional" />
        </label>
        <label className="block text-sm font-semibold text-navy">Imagem JPG, PNG ou WEBP (até 5 MB)
          <input className="mt-1 block w-full text-sm font-normal" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setProofFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={proofAnon} onChange={(e) => setProofAnon(e.target.checked)} /> Confirmo que a imagem foi anonimizada e não contém dados pessoais</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={proofPublish} onChange={(e) => setProofPublish(e.target.checked)} /> Publicar na home agora</label>
        <button type="button" className="rounded-2xl bg-electric px-4 py-2 font-bold text-white" onClick={() => void uploadProof()}>Enviar comprovante</button>
        {proofMessage && <p className="text-sm text-navy/70">{proofMessage}</p>}
        {proofs.length === 0 && <p className="text-sm text-navy/60">Nenhum comprovante cadastrado.</p>}
        <ul className="grid gap-3">
          {proofs.map((proof) => {
            const src = institutionalProofPublicUrl(proof.storage_path)
            return (
              <li key={proof.id} className="flex flex-col gap-3 rounded-2xl border border-navy/10 p-3 sm:flex-row sm:items-center">
                {src ? <img src={src} alt={proof.title} className="h-28 w-full rounded-xl object-cover sm:h-20 sm:w-20" /> : <div className="h-20 w-20 rounded-xl bg-mist" />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-navy">{proof.title}</p>
                  {proof.caption && <p className="text-sm text-navy/65">{proof.caption}</p>}
                  <p className="text-xs text-navy/50">{proof.is_published ? 'Publicado' : 'Oculto'} · {proof.anonymized_confirmed ? 'Anonimizado' : 'Sem confirmação'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white" onClick={() => void toggleProof(proof, !proof.is_published)}>
                    {proof.is_published ? 'Ocultar' : 'Publicar'}
                  </button>
                  <button type="button" className="rounded-xl border border-navy/15 px-3 py-2 text-sm font-bold" onClick={() => void removeProof(proof)}>Excluir</button>
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-white p-4 shadow-card">
        <h2 className="text-base font-extrabold text-navy">Pagamentos e prova</h2>
        {field('pix_key', 'Chave Pix')}
        {field('pix_recipient_name', 'Recebedor Pix')}
        {field('default_exam_url', 'Link padrão da prova')}
        {field('ga4_id', 'GA4')}
        {field('meta_pixel_id', 'Meta Pixel')}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.cookie_banner_enabled} onChange={(e) => setForm({ ...form, cookie_banner_enabled: e.target.checked })} /> Banner de cookies ativo</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.mercadopago_ready} onChange={(e) => setForm({ ...form, mercadopago_ready: e.target.checked })} /> Mercado Pago pronto</label>
        <label className="block text-sm font-semibold">Texto da presell (JSON)
          <textarea className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" rows={5} value={copy} onChange={(e) => setCopy(e.target.value)} />
        </label>
        <button type="button" className="rounded-2xl bg-navy px-4 py-2 font-bold text-white" onClick={() => void save()}>Salvar</button>
        {message && <p className="text-sm text-navy/70">{message}</p>}
      </div>
    </AdminShell>
  )
}
