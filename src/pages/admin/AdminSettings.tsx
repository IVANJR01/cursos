import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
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
  pix_key: '', pix_recipient_name: '', default_exam_url: '', ga4_id: '', meta_pixel_id: '',
  cookie_banner_enabled: true, cookie_banner_text: '', presell_copy: {}, mercadopago_ready: false,
}

export function AdminSettings() {
  const { profile } = useAuth()
  const [form, setForm] = useState<Settings>(empty)
  const [copy, setCopy] = useState('{}')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabase || profile?.role !== 'admin') return
    void supabase.rpc('admin_get_settings').then(({ data }) => {
      if (!data) return
      const next = { ...empty, ...(data as Settings) }
      setForm(next)
      setCopy(JSON.stringify(next.presell_copy ?? {}, null, 2))
    })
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

  const field = (key: keyof Settings, label: string) => (
    <label className="block text-sm font-semibold text-navy">{label}
      <input className="mt-1 w-full rounded-xl border border-navy/10 px-3 py-2 font-normal" value={String(form[key] ?? '')} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )

  return (
    <AdminShell title="Configurações">
      {missing.length > 0 && <p className="mb-4 rounded-2xl bg-sun/30 p-3 text-sm text-navy">Campos obrigatórios em branco: {missing.join(', ')}.</p>}
      <p className="mb-4 text-sm text-navy/70">
        Formas de pagamento do checkout:{' '}
        <Link to="/admin/pagamentos" className="font-bold text-electric">abrir Pagamentos</Link>
        . Pix e Mercado Pago desta tela continuam como reserva enquanto a lista nova estiver vazia.
      </p>
      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-card">
        {field('site_name', 'Nome do site')}
        {field('site_url', 'URL do site')}
        {field('whatsapp_number', 'WhatsApp')}
        {field('whatsapp_default_message', 'Mensagem padrão do WhatsApp')}
        {field('certifying_institution_name', 'Instituição certificadora')}
        {field('certifying_institution_cnpj', 'CNPJ da certificadora')}
        {field('authorization_act', 'Ato de autorização')}
        {field('authorization_modality', 'Modalidade')}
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
