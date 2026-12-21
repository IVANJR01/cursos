import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { storedLeadId } from '../lib/leads'
import { checkoutUnlocked } from '../lib/checkout'
import { supabase } from '../lib/supabase'
import { captureUtms } from '../lib/utm'
import { PublicShell } from './PublicShell'

type Offer = { id: string; slug: string; title: string; price_cents: number; active: boolean }
type Instructions = {
  checkout_available: boolean
  price_cents: number
  pix_enabled?: boolean
  pix_key?: string
  pix_recipient_name?: string
  mercadopago_ready?: boolean
  enrollment_status?: string
}

const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const PROOF_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function Enroll() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const { ready, session, profile } = useAuth()
  const [courseTitle, setCourseTitle] = useState('')
  const [offers, setOffers] = useState<Offer[]>([])
  const [message, setMessage] = useState('Carregando…')
  const [pay, setPay] = useState<Instructions | null>(null)
  const [enrollmentId, setEnrollmentId] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    captureUtms()
    if (!supabase || !slug) {
      setPay({ checkout_available: false, price_cents: 0 })
      setMessage('A matrícula online ainda não está disponível. Fale com o atendimento para receber orientação.')
      return
    }
    const client = supabase
    void (async () => {
      const { data: course } = await client.from('courses').select('id, title').eq('slug', slug).eq('published', true).maybeSingle()
      if (!course) {
        setMessage('Curso não encontrado.')
        return
      }
      setCourseTitle(course.title)
      const { data: offerRows } = await client.from('offers').select('id, slug, title, price_cents, active').eq('course_id', course.id).eq('active', true)
      setOffers((offerRows ?? []) as Offer[])
      const offer = offerRows?.[0]
      if (!offer) {
        setMessage('Não há oferta ativa para este curso.')
        return
      }
      const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
      const available = checkoutUnlocked(Boolean(status?.checkout_available), Number(status?.price_cents ?? 0))
      if (!available) {
        setPay({ checkout_available: false, price_cents: 0 })
        setMessage('O checkout direto está oculto porque o preço ou o meio de pagamento ainda não foi configurado. Use o atendimento para seguir.')
        return
      }
      setPay({ checkout_available: true, price_cents: 0 })
      setMessage('Entre na sua conta de aluno e aceite os termos para iniciar a matrícula.')
    })()
  }, [slug])

  const start = async () => {
    if (!supabase || !profile || !session) return
    if (profile.role !== 'aluno') {
      setError('A matrícula é feita com uma conta de aluno.')
      return
    }
    if (!accepted) {
      setError('É preciso aceitar os Termos e a Política de Privacidade.')
      return
    }
    setBusy(true)
    setError('')
    const attribution = captureUtms()
    const leadId = storedLeadId()
    const { error: consentError } = await supabase.from('consents').insert([
      { profile_id: profile.id, kind: 'termos', consent_text: 'Aceite dos Termos de uso na matrícula.' },
      { profile_id: profile.id, kind: 'privacidade', consent_text: 'Aceite da Política de Privacidade na matrícula.' },
    ])
    if (consentError) {
      setBusy(false)
      setError('Não foi possível registrar o aceite.')
      return
    }
    const { data, error: startError } = await supabase.rpc('start_enrollment', {
      p_course_slug: slug,
      p_lead_id: leadId,
      p_utm_source: attribution.utm_source,
      p_utm_medium: attribution.utm_medium,
      p_utm_campaign: attribution.utm_campaign,
      p_utm_content: attribution.utm_content,
      p_utm_term: attribution.utm_term,
      p_fbclid: attribution.fbclid,
      p_gclid: attribution.gclid,
    })
    if (startError || !data?.checkout_available || !data?.enrollment_id) {
      setBusy(false)
      setPay({ checkout_available: false, price_cents: 0 })
      setMessage('O checkout direto está oculto porque o preço ou o meio de pagamento ainda não foi configurado. Use o atendimento para seguir.')
      return
    }
    const { data: instructions, error: payError } = await supabase.rpc('checkout_instructions', { p_enrollment_id: data.enrollment_id })
    setBusy(false)
    if (payError || !checkoutUnlocked(Boolean(instructions?.checkout_available), Number(instructions?.price_cents ?? 0))) {
      setMessage('O checkout não está disponível agora. Fale com o atendimento.')
      setPay({ checkout_available: false, price_cents: 0 })
      return
    }
    setEnrollmentId(data.enrollment_id)
    setPay(instructions as Instructions)
    setMessage(`Matrícula de ${courseTitle}. O valor abaixo vem da oferta cadastrada.`)
  }

  const payMercadoPago = async () => {
    if (!supabase || !enrollmentId) return
    setBusy(true)
    setError('')
    const { data, error: fnError } = await supabase.functions.invoke('create-mp-preference', {
      body: { enrollment_id: enrollmentId },
    })
    setBusy(false)
    if (fnError || !data?.checkout_url) {
      setError('Não foi possível abrir o Mercado Pago. Tente de novo ou use o Pix manual, se estiver disponível.')
      return
    }
    window.location.href = data.checkout_url as string
  }

  const sendProof = async (file: File | undefined) => {
    if (!supabase || !profile || !enrollmentId || !file) return
    if (!PROOF_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Envie PDF, JPG, PNG ou WEBP de até 10 MB.')
      return
    }
    setBusy(true)
    setError('')
    const path = `${profile.id}/${enrollmentId}/${crypto.randomUUID()}.${PROOF_EXT[file.type]}`
    const uploaded = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type, upsert: false })
    if (uploaded.error) {
      setBusy(false)
      setError('Não foi possível enviar o comprovante.')
      return
    }
    const { error: proofError } = await supabase.rpc('submit_pix_proof', {
      p_enrollment_id: enrollmentId,
      p_proof_storage_path: path,
    })
    setBusy(false)
    if (proofError) {
      setError('O comprovante foi enviado, mas o pagamento não pôde ser registrado.')
      return
    }
    setMessage('Comprovante recebido. O pagamento fica pendente até a conferência da equipe.')
  }

  const retorno = params.get('retorno')
  const locked = pay?.checkout_available === false

  return (
    <PublicShell title="Matrícula">
      <p className="text-navy/70">{courseTitle ? `${courseTitle}. ` : ''}{message}</p>
      {offers.length > 0 && (
        <ul className="mt-3 text-sm text-navy/60">
          {offers.map((offer) => <li key={offer.id}>{offer.title}</li>)}
        </ul>
      )}
      {retorno && <p className="mt-3 text-sm text-navy/70">Retorno do pagamento: {retorno}. A confirmação oficial chega pelo Mercado Pago, não por este endereço.</p>}

      {ready && !session && message !== 'Carregando…' && !locked && (
        <p className="mt-4">
          <Link to="/entrar" state={{ from: `/matricula/${slug}` }} className="font-bold text-electric">Entrar ou criar conta de aluno</Link>
        </p>
      )}

      {session && profile?.role === 'aluno' && !locked && !enrollmentId && message !== 'Carregando…' && pay === null && (
        <div className="mt-4 space-y-3">
          <label className="flex items-start gap-2 text-sm text-navy/80">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>Li e aceito os <Link to="/termos" className="font-semibold text-electric">Termos</Link> e a <Link to="/privacidade" className="font-semibold text-electric">Privacidade</Link>.</span>
          </label>
          <button type="button" disabled={busy} onClick={() => void start()} className="rounded-2xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-60">
            Iniciar matrícula
          </button>
        </div>
      )}

      {pay?.checkout_available && pay.price_cents > 0 && (
        <div className="mt-4 space-y-4 rounded-2xl bg-white p-4 shadow-card">
          <p className="font-bold text-navy">
            Valor: {(pay.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          {pay.mercadopago_ready && (
            <button type="button" disabled={busy} onClick={() => void payMercadoPago()} className="rounded-2xl bg-electric px-5 py-3 font-bold text-white disabled:opacity-60">
              Pagar com Mercado Pago
            </button>
          )}
          {pay.pix_enabled && pay.pix_key && pay.pix_recipient_name && (
            <div className="space-y-2 text-sm text-navy/80">
              <p>Pix manual para {pay.pix_recipient_name}</p>
              <p><code>{pay.pix_key}</code></p>
              <label className="block font-semibold text-navy">
                Comprovante
                <input className="mt-1 block" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => void sendProof(e.target.files?.[0])} />
              </label>
            </div>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {(locked || !supabase) && message !== 'Carregando…' && (
        <Link to="/#contato" className="mt-4 inline-block font-bold text-electric">Falar com o atendimento</Link>
      )}
    </PublicShell>
  )
}
