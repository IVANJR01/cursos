import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { storedLeadId } from '../lib/leads'
import { checkoutDisplayOpen, checkoutUnlocked } from '../lib/checkout'
import { parseCheckoutMethods, type CheckoutPaymentMethod } from '../lib/paymentMethods'
import { safeCheckoutUrl } from '../lib/safeContent'
import { supabase } from '../lib/supabase'
import { captureUtms } from '../lib/utm'
import { getWhatsAppLink } from '../lib/whatsapp'
import { PublicShell } from './PublicShell'

type Offer = { id: string; slug: string; title: string; price_cents: number; active: boolean }

function methodsFromInstructions(instructions: Record<string, unknown> | null): CheckoutPaymentMethod[] {
  if (!instructions) return []
  const next: CheckoutPaymentMethod[] = []
  if (instructions.pix_enabled && instructions.pix_key && instructions.pix_recipient_name) {
    next.push({
      id: null,
      name: 'Pix manual',
      method_type: 'pix_manual',
      provider_name: null,
      description: null,
      instructions: 'Pague o valor da oferta e envie o comprovante. A matrícula só é liberada depois da conferência.',
      button_label: 'Já paguei, enviar comprovante',
      public_config: { pix_key: instructions.pix_key, pix_recipient_name: instructions.pix_recipient_name },
      supports_installments: false,
      max_installments: null,
      course_id: null,
      sort_order: 0,
      ready: true,
      status_badge: 'ativa',
      fallback: true,
    })
  }
  if (instructions.mercadopago_ready) {
    next.push({
      id: null,
      name: 'Mercado Pago',
      method_type: 'mercadopago_api',
      provider_name: 'Mercado Pago',
      description: null,
      instructions: 'A confirmação oficial chega pelo Mercado Pago.',
      button_label: 'Pagar com Mercado Pago',
      public_config: { environment: 'production', readiness: true },
      supports_installments: true,
      max_installments: null,
      course_id: null,
      sort_order: 1,
      ready: true,
      status_badge: 'ativa',
      fallback: true,
    })
  }
  return next
}

async function loadMethods(id: string, price: number, enrollment?: string, offerSlug = '') {
  if (!supabase) return [] as CheckoutPaymentMethod[]
  const { data, error: rpcError } = await supabase.rpc('get_checkout_payment_methods', { p_course_id: id })
  let next = rpcError ? [] : parseCheckoutMethods(data)
  if (next.length === 0 && enrollment) {
    const { data: instructions } = await supabase.rpc('checkout_instructions', { p_enrollment_id: enrollment })
    next = methodsFromInstructions((instructions ?? null) as Record<string, unknown> | null)
  }
  if (next.length === 0 && !enrollment && offerSlug) {
    const { data: status } = await supabase.rpc('checkout_status', { p_offer_slug: offerSlug })
    if (status?.pix_enabled || status?.card_enabled) {
      next = [{
        id: null,
        name: 'Checkout',
        method_type: status?.pix_enabled ? 'pix_manual' : 'mercadopago_api',
        provider_name: null,
        description: null,
        instructions: null,
        button_label: null,
        public_config: {},
        supports_installments: false,
        max_installments: null,
        course_id: id,
        sort_order: 0,
        ready: true,
        status_badge: 'ativa',
        fallback: true,
      }]
    }
  }
  if (!checkoutDisplayOpen(price, next)) return []
  return next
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
  const [courseId, setCourseId] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [offers, setOffers] = useState<Offer[]>([])
  const [message, setMessage] = useState('Carregando…')
  const [priceCents, setPriceCents] = useState(0)
  const [methods, setMethods] = useState<CheckoutPaymentMethod[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [enrollmentId, setEnrollmentId] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [openedExternal, setOpenedExternal] = useState('')

  const lockCheckout = (text: string) => {
    setCheckoutOpen(false)
    setPriceCents(0)
    setMethods([])
    setMessage(text)
  }

  useEffect(() => {
    captureUtms()
    if (!supabase || !slug) {
      lockCheckout('A matrícula online ainda não está disponível. Fale com o atendimento para receber orientação.')
      return
    }
    const client = supabase
    void (async () => {
      const { data: course } = await client.from('courses').select('id, title').eq('slug', slug).eq('published', true).maybeSingle()
      if (!course) {
        setMessage('Curso não encontrado.')
        return
      }
      setCourseId(course.id)
      setCourseTitle(course.title)
      const { data: offerRows } = await client.from('offers').select('id, slug, title, price_cents, active').eq('course_id', course.id).eq('active', true)
      setOffers((offerRows ?? []) as Offer[])
      const offer = offerRows?.[0]
      if (!offer) {
        setMessage('Não há oferta ativa para este curso.')
        return
      }
      const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
      const price = Number(status?.price_cents ?? 0)
      const available = checkoutUnlocked(Boolean(status?.checkout_available), price)
      const nextMethods = available ? await loadMethods(course.id, price, undefined, offer.slug) : []
      if (!available || nextMethods.length === 0) {
        lockCheckout('O checkout direto está oculto porque o preço ou o meio de pagamento ainda não foi configurado. Use o atendimento para seguir.')
        return
      }
      setPriceCents(0)
      setCheckoutOpen(true)
      setMessage('Entre na sua conta de aluno e aceite os termos para iniciar a matrícula.')
    })()
  }, [slug])

  const start = async () => {
    if (!supabase || !profile || !session || !courseId) return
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
      lockCheckout('O checkout direto está oculto porque o preço ou o meio de pagamento ainda não foi configurado. Use o atendimento para seguir.')
      return
    }
    const price = Number(data.price_cents ?? 0)
    const nextMethods = await loadMethods(courseId, price, data.enrollment_id, offers[0]?.slug ?? '')
    setBusy(false)
    if (!checkoutDisplayOpen(price, nextMethods)) {
      lockCheckout('O checkout não está disponível agora. Fale com o atendimento.')
      return
    }
    setEnrollmentId(data.enrollment_id)
    setPriceCents(price)
    setMethods(nextMethods)
    setCheckoutOpen(true)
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
      setError('Não foi possível abrir o Mercado Pago. Tente de novo ou use outro meio disponível.')
      return
    }
    const safe = safeCheckoutUrl(String(data.checkout_url))
    if (!safe) {
      setError('O endereço de pagamento recebido não é seguro.')
      return
    }
    window.location.href = safe
  }

  const uploadProof = async (file: File | undefined) => {
    if (!supabase || !profile || !enrollmentId || !file) return null
    if (!PROOF_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Envie PDF, JPG, PNG ou WEBP de até 10 MB.')
      return null
    }
    const path = `${profile.id}/${enrollmentId}/${crypto.randomUUID()}.${PROOF_EXT[file.type]}`
    const uploaded = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type, upsert: false })
    if (uploaded.error) {
      setError('Não foi possível enviar o comprovante.')
      return null
    }
    return path
  }

  const sendPixProof = async (file: File | undefined) => {
    if (!supabase || !enrollmentId) return
    setBusy(true)
    setError('')
    const path = await uploadProof(file)
    if (!path) {
      setBusy(false)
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

  const openExternal = async (method: CheckoutPaymentMethod) => {
    if (!supabase || !enrollmentId || !method.id) return
    const preview = safeCheckoutUrl(String(method.public_config.checkout_url ?? ''))
    if (!preview) {
      setError('O link de pagamento precisa começar com https://.')
      return
    }
    setBusy(true)
    setError('')
    const { data, error: rpcError } = await supabase.rpc('start_external_payment', {
      p_enrollment_id: enrollmentId,
      p_payment_method_id: method.id,
    })
    setBusy(false)
    const safe = safeCheckoutUrl(String(data?.checkout_url ?? ''))
    if (rpcError || !safe) {
      setError(rpcError?.message || 'Não foi possível registrar o pagamento pendente.')
      return
    }
    setOpenedExternal(method.id)
    setMessage('Pagamento registrado como pendente. Voltar do link não aprova a matrícula. A equipe confere em Financeiro.')
    window.open(safe, '_blank', 'noopener,noreferrer')
  }

  const sendExternalProof = async (method: CheckoutPaymentMethod, file: File | undefined) => {
    if (!supabase || !enrollmentId || !method.id) return
    setBusy(true)
    setError('')
    const path = await uploadProof(file)
    if (!path) {
      setBusy(false)
      return
    }
    const { error: rpcError } = await supabase.rpc('start_external_payment', {
      p_enrollment_id: enrollmentId,
      p_payment_method_id: method.id,
      p_proof_path: path,
    })
    setBusy(false)
    if (rpcError) {
      setError('O comprovante foi enviado, mas o pagamento não pôde ser registrado.')
      return
    }
    setMessage('Comprovante recebido. O pagamento continua pendente até a conferência da equipe. Voltar do link não aprova a matrícula.')
  }

  const retorno = params.get('retorno')
  const locked = !checkoutOpen

  return (
    <PublicShell title="Matrícula">
      <p className="text-navy/70">{courseTitle ? `${courseTitle}. ` : ''}{message}</p>
      {offers.length > 0 && (
        <ul className="mt-3 text-sm text-navy/60">
          {offers.map((offer) => <li key={offer.id}>{offer.title}</li>)}
        </ul>
      )}
      {retorno && <p className="mt-3 text-sm text-navy/70">Retorno do pagamento: {retorno}. Voltar deste endereço não aprova a matrícula. A confirmação depende da conferência da equipe ou do Mercado Pago, quando a API estiver ativa.</p>}

      {ready && !session && message !== 'Carregando…' && !locked && (
        <p className="mt-4">
          <Link to="/entrar" state={{ from: `/matricula/${slug}` }} className="font-bold text-electric">Entrar ou criar conta de aluno</Link>
        </p>
      )}

      {session && profile?.role === 'aluno' && !locked && !enrollmentId && message !== 'Carregando…' && priceCents === 0 && (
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

      {checkoutOpen && priceCents > 0 && methods.length > 0 && (
        <div className="mt-4 space-y-4 rounded-2xl bg-white p-4 shadow-card">
          <p className="font-bold text-navy">
            Valor: {(priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </p>
          {methods.map((method) => {
            const pixKey = String(method.public_config.pix_key ?? '')
            const pixName = String(method.public_config.pix_recipient_name ?? '')
            const checkoutUrl = safeCheckoutUrl(String(method.public_config.checkout_url ?? ''))
            const whatsapp = String(method.public_config.whatsapp_number ?? '')
            const customMessage = String(method.public_config.custom_message ?? '')
            const wa = whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(customMessage || `Quero pagar a matrícula de ${courseTitle}.`)}` : getWhatsAppLink(customMessage || undefined)

            return (
              <div key={method.id ?? method.method_type} className="space-y-2 rounded-2xl border border-navy/10 p-3">
                <p className="font-bold text-navy">{method.name}</p>
                {method.instructions && <p className="text-sm text-navy/70">{method.instructions}</p>}
                {method.supports_installments && method.max_installments && (
                  <p className="text-sm text-navy/60">Parcelamento informado pela plataforma: até {method.max_installments}x. O valor cobrado continua o da oferta.</p>
                )}
                {method.method_type === 'mercadopago_api' && method.ready && (
                  <button type="button" disabled={busy} onClick={() => void payMercadoPago()} className="rounded-2xl bg-electric px-5 py-3 font-bold text-white disabled:opacity-60">
                    {method.button_label || 'Pagar com Mercado Pago'}
                  </button>
                )}
                {method.method_type === 'pix_manual' && pixKey && pixName && (
                  <div className="space-y-2 text-sm text-navy/80">
                    <p>Pix manual para {pixName}</p>
                    <p><code>{pixKey}</code></p>
                    {method.public_config.pix_bank ? <p>Banco: {String(method.public_config.pix_bank)}</p> : null}
                    <label className="block font-semibold text-navy">
                      Comprovante
                      <input className="mt-1 block" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => void sendPixProof(e.target.files?.[0])} />
                    </label>
                  </div>
                )}
                {method.method_type === 'external_link' && checkoutUrl && method.id && (
                  <div className="space-y-2 text-sm text-navy/80">
                    <p>Abrir o link ou voltar dele não aprova a matrícula. O pagamento fica pendente até a conferência da equipe.</p>
                    <button type="button" disabled={busy} onClick={() => void openExternal(method)} className="rounded-2xl bg-electric px-5 py-3 font-bold text-white disabled:opacity-60">
                      {method.button_label || 'Pagar agora'}
                    </button>
                    {openedExternal === method.id && (
                      <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="block font-bold text-electric">Abrir o link de novo</a>
                    )}
                    <label className="block font-semibold text-navy">
                      Comprovante opcional
                      <input className="mt-1 block" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => void sendExternalProof(method, e.target.files?.[0])} />
                    </label>
                  </div>
                )}
                {method.method_type === 'whatsapp_manual' && wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-2xl bg-whatsapp px-5 py-3 font-bold text-white">
                    {method.button_label || 'Falar no WhatsApp'}
                  </a>
                )}
              </div>
            )
          })}
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      {(locked || !supabase) && message !== 'Carregando…' && (
        <Link to="/#contato" className="mt-4 inline-block font-bold text-electric">Falar com o atendimento</Link>
      )}
    </PublicShell>
  )
}
