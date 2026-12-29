import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  institutionalProofPublicUrl,
  listAdminInstitutionalProofs,
  uploadInstitutionalProofFile,
  type InstitutionalProof,
} from '../../lib/institutionalProofs'
import { supabase } from '../../lib/supabase'
import { AdminShell } from './AdminShell'
import { Card, Notice, outline, solid } from './ui'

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
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const { hash } = useLocation()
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
    void supabase.rpc('admin_get_settings').then(({ data, error: loadError }) => {
      // Sem os valores atuais, salvar apagaria o que já existe.
      if (loadError || !data) {
        setError('Não consegui carregar os dados do site. Atualize a página.')
        return
      }
      const next = { ...empty, ...(data as Settings) }
      setForm(next)
      setCopy(JSON.stringify(next.presell_copy ?? {}, null, 2))
      setLoaded(true)
    })
    void loadProofs()
  }, [profile])

  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [loaded, hash])

  if (profile?.role !== 'admin') {
    return <AdminShell title="Dados do site"><p className="text-navy/75">Só o administrador muda os dados do site.</p></AdminShell>
  }

  const save = async () => {
    if (!supabase || !loaded) return
    setMessage('')
    let presell: Record<string, string> = {}
    try {
      presell = JSON.parse(copy) as Record<string, string>
    } catch {
      setError('O campo "Textos da página inicial", em Avançado, está com formato inválido.')
      return
    }
    // A tela mostra menos campos, mas o envio leva todos para nada se perder.
    const { error: saveError } = await supabase.rpc('admin_save_settings', { p_settings: { ...form, presell_copy: presell } })
    setError(saveError?.message ?? '')
    setMessage(saveError ? '' : 'Dados salvos.')
  }

  const field = (key: keyof Settings, label: string, hint?: string) => (
    <label className="block text-sm font-semibold text-navy">{label}
      <input className="field" value={String(form[key] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      {hint && <span className="mt-1 block text-xs font-normal text-navy/70">{hint}</span>}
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

  const saveButton = <button type="button" className={`${solid} mt-4`} disabled={!loaded} onClick={() => void save()}>Salvar</button>

  return (
    <AdminShell title="Dados do site">
      <div className="sticky top-2 z-10"><Notice error={error} message={message} /></div>
      <div className="grid gap-5">
        <Card title="Atendimento">
          <div className="mt-3 grid gap-3">
            {field('whatsapp_number', 'WhatsApp com DDD', 'Exemplo: 88 99999-9999. É para ele que os botões do site levam.')}
            {field('whatsapp_default_message', 'Mensagem que já vem escrita para o cliente')}
          </div>
          {saveButton}
        </Card>

        <Card title="Instituição que certifica" id="instituicao">
          <p className="mt-1 text-sm text-navy/75">Copie do documento de autorização da instituição. O site só mostra a instituição quando os quatro primeiros campos estiverem preenchidos.</p>
          <div className="mt-3 grid gap-3">
            {field('certifying_institution_name', 'Razão social')}
            {field('certifying_institution_cnpj', 'CNPJ')}
            {field('authorization_modality', 'Modalidade autorizada')}
            {field('authorization_act', 'Ato ou portaria de autorização')}
            {field('authorization_consult_url', 'Link para consultar a autorização', 'Opcional. Começa com https://')}
            {field('certificate_consult_url', 'Link para consultar o certificado', 'Opcional. Começa com https://')}
          </div>
          {saveButton}
        </Card>

        <Card title="Imagens de comprovação">
          <p className="mt-1 text-sm text-navy/75">Só imagens com os dados pessoais cobertos: nome completo, CPF, RG, telefone, e-mail, endereço e dados bancários.</p>
          <div className="mt-3 grid gap-3">
        <label className="block text-sm font-semibold text-navy">Título
          <input className="field" value={proofTitle} onChange={(e) => setProofTitle(e.target.value)} placeholder="Ex.: Modelo de certificado" />
        </label>
        <label className="block text-sm font-semibold text-navy">Legenda
          <input className="field" value={proofCaption} onChange={(e) => setProofCaption(e.target.value)} placeholder="Opcional" />
        </label>
        <label className="block text-sm font-semibold text-navy">Imagem JPG, PNG ou WEBP (até 5 MB)
          <input className="mt-1 block w-full text-sm font-normal" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setProofFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={proofAnon} onChange={(e) => setProofAnon(e.target.checked)} /> Confirmo que a imagem não mostra dados pessoais</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={proofPublish} onChange={(e) => setProofPublish(e.target.checked)} /> Mostrar no site agora</label>
        <button type="button" className={solid} onClick={() => void uploadProof()}>Enviar imagem</button>
        {proofMessage && <p className="text-sm text-navy/70">{proofMessage}</p>}
        {proofs.length === 0 && <p className="text-sm text-navy/60">Nenhuma imagem cadastrada.</p>}
        <ul className="grid gap-3">
          {proofs.map((proof) => {
            const src = institutionalProofPublicUrl(proof.storage_path)
            return (
              <li key={proof.id} className="flex flex-col gap-3 rounded-2xl border border-navy/10 p-3 sm:flex-row sm:items-center">
                {src ? <img src={src} alt={proof.title} className="h-28 w-full rounded-xl object-cover sm:h-20 sm:w-20" /> : <div className="h-20 w-20 rounded-xl bg-mist" />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-navy">{proof.title}</p>
                  {proof.caption && <p className="text-sm text-navy/65">{proof.caption}</p>}
                  <p className="text-xs text-navy/50">{proof.is_published ? 'Aparece no site' : 'Escondida'} · {proof.anonymized_confirmed ? 'Dados cobertos' : 'Sem confirmação'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={solid} onClick={() => void toggleProof(proof, !proof.is_published)}>
                    {proof.is_published ? 'Esconder' : 'Mostrar'}
                  </button>
                  <button type="button" className={outline} onClick={() => void removeProof(proof)}>Excluir</button>
                </div>
              </li>
            )
          })}
        </ul>
          </div>
        </Card>

        <details className="rounded-2xl bg-white p-4 shadow-card sm:p-5">
          <summary className="min-h-[44px] cursor-pointer py-2 text-lg font-extrabold text-navy">Avançado</summary>
          <p className="text-sm text-navy/75">Você não precisa mexer aqui para vender. <Link to="/admin/auditoria" className="font-bold text-electric">Ver histórico de alterações</Link></p>
          <div className="mt-3 grid gap-3">
            {field('site_name', 'Nome do site')}
            {field('site_url', 'Endereço do site')}
            {field('transparency_intro', 'Texto sobre a instituição na página inicial')}
            {field('default_exam_url', 'Link da prova usado quando o curso não tem o seu')}
            {field('ga4_id', 'Google Analytics (código G-)')}
            {field('meta_pixel_id', 'Pixel da Meta (número)')}
            {(form.pix_key || form.pix_recipient_name) && (
              <>
                {field('pix_key', 'Chave Pix antiga', 'Só vale enquanto "Como recebo" estiver vazio.')}
                {field('pix_recipient_name', 'Recebedor do Pix antigo')}
              </>
            )}
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={form.cookie_banner_enabled} onChange={(e) => setForm({ ...form, cookie_banner_enabled: e.target.checked })} /> Mostrar aviso de cookies</label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={form.mercadopago_ready} onChange={(e) => setForm({ ...form, mercadopago_ready: e.target.checked })} /> Mercado Pago automático já configurado no servidor</label>
            <label className="block text-sm font-semibold text-navy">Textos da página inicial (formato JSON)
              <textarea className="field" rows={5} value={copy} onChange={(e) => setCopy(e.target.value)} />
            </label>
          </div>
          {saveButton}
        </details>
      </div>
    </AdminShell>
  )
}
