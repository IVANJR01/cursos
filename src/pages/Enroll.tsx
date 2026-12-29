import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ExpressLeadForm } from '../components/ExpressLeadForm'
import { PaymentMethodsSkeleton } from '../components/Skeleton'
import { useExpressLead } from '../conversion/ExpressLeadContext'
import { checkoutDisplayOpen, checkoutUnlocked, formatOfferPrice } from '../lib/checkout'
import { checkoutHelpWhatsAppMessage, checkoutWhatsAppPayMessage, enrollmentFollowUpWhatsAppMessage, shortEnrollmentId, stageFromSlug } from '../lib/conversion'
import { loadAnswers } from '../lib/journey'
import { storedLeadId } from '../lib/leads'
import { forgetEnrollment, rememberEnrollment } from '../lib/pendingEnrollment'
import { parseCheckoutMethods, type CheckoutPaymentMethod } from '../lib/paymentMethods'
import { safeCheckoutUrl } from '../lib/safeContent'
import { supabase } from '../lib/supabase'
import { captureUtms } from '../lib/utm'
import { getWhatsAppLink } from '../lib/whatsapp'
import { Logo } from '../components/Header'
import { InstallmentTable } from '../components/InstallmentTable'
import { OfferPrice } from '../components/OfferPrice'
import { brl, longestInstallment, useInstallmentPlan } from '../lib/useInstallmentPlan'
import { MaterialNotice, StripePayment } from '../components/StripePayment'
import { CookieBanner } from '../components/Overlays'
import { useSiteSettings } from '../settings/SiteSettingsContext'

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
  let next = rpcError ? [] : parseCheckoutMethods(data).filter((method) => method.ready !== false)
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

function isProofFile(file: File) {
  return file.type === 'application/pdf' || file.type.startsWith('image/')
}

function proofExt(file: File) {
  if (file.type === 'application/pdf') return 'pdf'
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  if (file.type === 'image/jpeg') return 'jpg'
  return 'img'
}

function CheckoutSteps({ step, last }: { step: number; last: string }) {
  return (
    <ol className="mt-5 flex items-center gap-2">
      {['Dados', 'Pagamento', last].map((label, i) => {
        const n = i + 1
        return (
          <li key={label} aria-current={n === step ? 'step' : undefined} className={`flex items-center gap-2 ${i < 2 ? 'min-w-0 flex-1' : ''}`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${n < step ? 'bg-electric text-white' : n === step ? 'bg-navy text-sun' : 'bg-navy/10 text-navy/60'}`}>
              {n < step ? <Check className="h-4 w-4" aria-label="Concluído" /> : n}
            </span>
            <span className={`text-xs font-bold sm:text-sm ${n === step ? 'text-navy' : 'text-navy/60'}`}>{label}</span>
            {i < 2 && <span className="h-0.5 flex-1 rounded bg-navy/10" aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

export function Enroll() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const { ready, session, profile, signIn, signUp, signOut } = useAuth()
  const { settings } = useSiteSettings()
  const { openLead } = useExpressLead()
  const [cookies, setCookies] = useState(false)
  const [courseId, setCourseId] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)
  const [priceCents, setPriceCents] = useState(0)
  const [methods, setMethods] = useState<CheckoutPaymentMethod[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [enrollmentId, setEnrollmentId] = useState('')
  const [alreadyPaid, setAlreadyPaid] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [startAfterSignUp, setStartAfterSignUp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [openedExternal, setOpenedExternal] = useState('')
  const [proofSent, setProofSent] = useState(false)
  const [copied, setCopied] = useState('')
  const [authMode, setAuthMode] = useState<'criar' | 'entrar'>('criar')
  const [fullName, setFullName] = useState(() => loadAnswers().nome ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [payWay, setPayWay] = useState<'avista' | 'parcelado'>('avista')

  const priceLabel = formatOfferPrice(priceCents)
  const byStripe = methods.some((method) => method.method_type === 'stripe_checkout')
  const installments = byStripe ? methods.find((method) => method.method_type === 'mercadopago_api') : undefined
  const hasPlan = Boolean(installments)
  const bestPlan = longestInstallment(useInstallmentPlan(priceCents, hasPlan))
  const step = proofSent || openedExternal || (byStripe && enrollmentId && (alreadyPaid || params.get('retorno') === 'sucesso')) ? 3 : enrollmentId ? 2 : 1
  const locked = !checkoutOpen
  // No pagamento pela Stripe o cartão já mostra curso e valor: o resumo ao lado seria repetido.
  const paying = byStripe && step === 2 && !loading

  const lockCheckout = () => {
    setCheckoutOpen(false)
    setPriceCents(0)
    setMethods([])
  }

  useEffect(() => {
    captureUtms()
    if (!supabase || !slug) {
      setCourseTitle(slug === 'ensino-medio' ? 'Ensino Médio' : slug === 'ensino-fundamental' ? 'Ensino Fundamental' : '')
      lockCheckout()
      setLoading(false)
      return
    }
    const client = supabase
    void (async () => {
      const { data: course } = await client.from('courses').select('id, title').eq('slug', slug).eq('published', true).maybeSingle()
      if (!course) {
        setCourseTitle(slug === 'ensino-medio' ? 'Ensino Médio' : slug === 'ensino-fundamental' ? 'Ensino Fundamental' : '')
        lockCheckout()
        setLoading(false)
        return
      }
      setCourseId(course.id)
      setCourseTitle(course.title)
      const { data: offerRows } = await client.from('offers').select('id, slug, title, price_cents, active').eq('course_id', course.id).eq('active', true)
      setOffers((offerRows ?? []) as Offer[])
      const offer = offerRows?.[0]
      if (!offer) {
        lockCheckout()
        setLoading(false)
        return
      }
      const { data: status } = await client.rpc('checkout_status', { p_offer_slug: offer.slug })
      const price = Number(status?.price_cents ?? 0)
      const available = checkoutUnlocked(Boolean(status?.checkout_available), price)
      const nextMethods = available ? await loadMethods(course.id, price, undefined, offer.slug) : []
      if (!available || nextMethods.length === 0) {
        lockCheckout()
        setLoading(false)
        return
      }
      setPriceCents(price)
      setMethods(nextMethods)
      setCheckoutOpen(true)
      setLoading(false)
    })()
  }, [slug])

  useEffect(() => {
    if (!supabase || !session || !courseId || !checkoutOpen || enrollmentId) return
    void supabase.from('enrollments').select('id, status').eq('course_id', courseId).maybeSingle().then(({ data }) => {
      setAlreadyPaid(data?.status === 'ativa' || data?.status === 'concluida')
      if (!data?.id) return
      forgetEnrollment()
      setEnrollmentId(data.id)
    })
  }, [session, courseId, checkoutOpen, enrollmentId])

  // Quem volta do pagamento fica nesta tela até a confirmação chegar, sem precisar atualizar a página.
  const retorno = params.get('retorno')
  const waitingPayment = byStripe && Boolean(enrollmentId) && !alreadyPaid && (retorno === 'sucesso' || retorno === 'pendente')
  useEffect(() => {
    const client = supabase
    if (!client || !waitingPayment) return
    let tries = 0
    const timer = window.setInterval(() => {
      tries += 1
      if (tries >= 75) window.clearInterval(timer)
      void client.from('enrollments').select('status').eq('id', enrollmentId).maybeSingle().then(({ data }) => {
        if (data?.status === 'ativa' || data?.status === 'concluida') setAlreadyPaid(true)
      })
    }, 4000)
    return () => window.clearInterval(timer)
  }, [waitingPayment, enrollmentId])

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
      lockCheckout()
      return
    }
    const price = Number(data.price_cents ?? 0)
    const nextMethods = await loadMethods(courseId, price, data.enrollment_id, offers[0]?.slug ?? '')
    setBusy(false)
    if (!checkoutDisplayOpen(price, nextMethods)) {
      lockCheckout()
      return
    }
    forgetEnrollment()
    setEnrollmentId(data.enrollment_id)
    setPriceCents(price)
    setMethods(nextMethods)
    setCheckoutOpen(true)
  }

  // Conta criada com os termos já aceitos: segue sozinho para o pagamento.
  useEffect(() => {
    if (!startAfterSignUp || !session || profile?.id !== session.user.id || !courseId) return
    setStartAfterSignUp(false)
    void start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAfterSignUp, session, profile, courseId])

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
    if (!isProofFile(file) || file.size > 10 * 1024 * 1024) {
      setError('Envie imagem ou PDF de até 10 MB.')
      return null
    }
    const path = `${profile.id}/${enrollmentId}/${crypto.randomUUID()}.${proofExt(file)}`
    const uploaded = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false })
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
    setProofSent(true)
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
    setProofSent(true)
  }

  const copyPix = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key)
      setCopied(key)
    } catch {
      setError('Não foi possível copiar a chave Pix.')
    }
  }

  const helpWa = getWhatsAppLink(checkoutHelpWhatsAppMessage(courseTitle || 'o curso', priceCents))
  const followWa = enrollmentId ? getWhatsAppLink(enrollmentFollowUpWhatsAppMessage(courseTitle || 'o curso', enrollmentId)) : null
  const awaitingExternal = Boolean(openedExternal || (retorno && retorno !== 'cancelado' && retorno !== 'falha'))
  const stage = stageFromSlug(slug)

  const terms = (
    <>
      {!byStripe && <p className="text-sm text-navy/75">O certificado é emitido pela instituição de ensino, depois da sua aprovação.</p>}
      <label className="flex items-start gap-2 text-sm text-navy/80">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span>
          Li e aceito os{' '}
          <a href="/termos" target="_blank" rel="noopener noreferrer" className="font-semibold text-electric">Termos</a>
          {' '}e a{' '}
          <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-electric">Privacidade</a>.
          {/* Tem de aparecer antes de pagar: quem compra precisa saber que não é um certificado. */}
          {byStripe && <strong> Preparatório para o Encceja, não inclui certificado.</strong>}
        </span>
      </label>
    </>
  )

  const summary = useMemo(() => (
    <aside className="rounded-2xl bg-white p-4 shadow-card lg:sticky lg:top-24">
      <p className="text-xs font-bold uppercase tracking-wider text-electric">Resumo</p>
      <h2 className="mt-2 text-xl font-extrabold text-navy">{courseTitle || 'Curso'}</h2>
      {priceLabel && checkoutOpen && <div className="mt-2"><OfferPrice priceCents={priceCents} installments={hasPlan} large={false} /></div>}
      {!priceLabel && <p className="mt-2 text-sm text-navy/70">Consulte condições com o atendimento.</p>}
      <ol className="mt-4 space-y-2 text-sm text-navy/75">
        <li className={step >= 1 ? 'font-bold text-navy' : ''}>1. Seus dados</li>
        <li className={step >= 2 ? 'font-bold text-navy' : ''}>2. Pagamento</li>
        <li className={step >= 3 ? 'font-bold text-navy' : ''}>3. {byStripe ? 'Confirmação' : 'Comprovante e próximo passo'}</li>
      </ol>
    </aside>
  ), [byStripe, checkoutOpen, courseTitle, hasPlan, priceCents, priceLabel, step])

  return (
    <div className="min-h-screen bg-mist">
      <header className="border-b border-white/10 bg-navy px-4 py-3 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-2">
            <p className="hidden text-sm font-semibold text-white/85 sm:block">Ambiente protegido</p>
            {helpWa ? (
              <a href={helpWa} target="_blank" rel="noopener noreferrer" className="btn-touch inline-flex items-center whitespace-nowrap rounded-2xl bg-white/10 px-3 text-sm font-bold text-white">
                <span className="sm:hidden">Ajuda</span>
                <span className="hidden sm:inline">Precisa de ajuda? WhatsApp</span>
              </a>
            ) : (
              <button type="button" onClick={() => openLead({ stage, courseSlug: slug, source: 'checkout-ajuda' })} className="btn-touch whitespace-nowrap rounded-2xl bg-white/10 px-3 text-sm font-bold text-white">
                <span className="sm:hidden">Ajuda</span>
                <span className="hidden sm:inline">Precisa de ajuda?</span>
              </button>
            )}
          </div>
        </div>
        <p className="mx-auto mt-2 max-w-6xl text-xs font-semibold text-white/80 sm:hidden">Ambiente protegido</p>
      </header>
      <CookieBanner forceOpen={cookies} onClose={() => setCookies(false)} />

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className={`mb-4 lg:hidden ${paying ? 'hidden' : ''}`}>
          <button type="button" className="btn-touch flex w-full items-center justify-between rounded-2xl bg-white px-4 font-bold text-navy shadow-card" onClick={() => setSummaryOpen((v) => !v)} aria-expanded={summaryOpen}>
            <span>{courseTitle || 'Resumo do pedido'}</span>
            <span className="py-2 text-right">
              {!priceLabel || !checkoutOpen ? 'Ver resumo' : !bestPlan ? priceLabel : (
                <>
                  <span className="block whitespace-nowrap">{bestPlan.count}x de {brl(bestPlan.amount)}</span>
                  <span className="block whitespace-nowrap text-xs text-navy/70">ou {priceLabel} à vista</span>
                </>
              )}
            </span>
          </button>
          {summaryOpen && <div className="mt-2">{summary}</div>}
        </div>

        <div className={paying ? 'mx-auto max-w-xl' : 'grid gap-6 lg:grid-cols-[1.2fr_0.8fr]'}>
          <section className="min-w-0">
            <h1 className="font-extrabold text-navy">Matrícula</h1>
            <CheckoutSteps step={step} last={byStripe ? 'Pronto' : 'Comprovante'} />

            {loading && <div className="mt-6"><PaymentMethodsSkeleton /></div>}

            {retorno && !alreadyPaid && (
              <p className="mt-4 rounded-2xl bg-white p-4 text-sm text-navy/80 shadow-card">
                {byStripe
                  ? retorno === 'cancelado'
                    ? 'Você saiu sem pagar. Nada foi cobrado. Quando quiser, é só tentar de novo.'
                    : retorno === 'falha'
                      ? 'O pagamento não foi concluído. Você pode tentar de novo aqui embaixo.'
                      : 'Recebemos seu retorno. Assim que o pagamento for confirmado, a matrícula é liberada sozinha.'
                  : `Retorno do pagamento: ${retorno}. Voltar deste endereço não aprova a matrícula. A confirmação depende da conferência da equipe.`}
              </p>
            )}
            {retorno && enrollmentId && !proofSent && methods.some((method) => method.method_type === 'external_link') && (
              <label className="mt-4 block rounded-2xl bg-white p-4 text-sm font-semibold text-navy shadow-card">
                Enviar comprovante depois do link externo
                <input className="mt-2 block w-full text-base" type="file" accept="image/*,.pdf" onChange={(e) => {
                  const method = methods.find((item) => item.method_type === 'external_link' && item.id)
                  if (method) void sendExternalProof(method, e.target.files?.[0])
                }} />
              </label>
            )}

            {!loading && locked && (
              <div className="mt-6 rounded-2xl bg-white p-5 shadow-card">
                <p className="text-navy/80">A matrícula deste curso começa pelo atendimento. Deixe seus dados e a equipe explica os requisitos, os valores e as formas de pagamento.</p>
                <div className="mt-4">
                  <ExpressLeadForm defaultStage={stage} courseSlug={slug} source="checkout-bloqueado" />
                </div>
              </div>
            )}

            {!loading && checkoutOpen && needsConfirmation && (
              <div className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-card" role="status">
                <h2 className="text-xl font-extrabold text-navy">Confirme seu e-mail</h2>
                <p className="text-sm text-navy/75">Enviamos um link de confirmação. Depois de confirmar, volte e entre para continuar a matrícula deste curso.</p>
                <button type="button" className="btn-dark w-full" onClick={() => { setNeedsConfirmation(false); setAuthMode('entrar') }}>
                  Já confirmei, entrar
                </button>
                {helpWa ? (
                  <a href={helpWa} target="_blank" rel="noopener noreferrer" className="btn-touch inline-flex w-full items-center justify-center rounded-2xl border border-navy/15 font-bold text-navy">Falar no WhatsApp</a>
                ) : (
                  <button type="button" onClick={() => openLead({ stage, courseSlug: slug, source: 'checkout-confirmacao' })} className="btn-touch w-full rounded-2xl border border-navy/15 font-bold text-navy">Pedir ajuda</button>
                )}
              </div>
            )}

            {!loading && checkoutOpen && ready && !session && !needsConfirmation && (
              <form
                className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-card"
                onSubmit={async (e) => {
                  e.preventDefault()
                  setError('')
                  if (authMode === 'entrar') {
                    const err = await signIn(email, password)
                    if (err) setError(err)
                    return
                  }
                  if (!accepted) {
                    setError('É preciso aceitar os Termos e a Política de Privacidade.')
                    return
                  }
                  setBusy(true)
                  rememberEnrollment(slug)
                  const result = await signUp(email, password, fullName)
                  setBusy(false)
                  if (result.error) setError(result.error)
                  else if (result.needsConfirmation) setNeedsConfirmation(true)
                  else setStartAfterSignUp(true)
                }}
              >
                <div className="flex gap-2">
                  <button type="button" className={`btn-touch flex-1 rounded-2xl px-3 font-bold ${authMode === 'criar' ? 'bg-navy text-white' : 'bg-mist text-navy'}`} onClick={() => setAuthMode('criar')}>Criar minha conta</button>
                  <button type="button" className={`btn-touch flex-1 rounded-2xl px-3 font-bold ${authMode === 'entrar' ? 'bg-navy text-white' : 'bg-mist text-navy'}`} onClick={() => setAuthMode('entrar')}>Já tenho conta</button>
                </div>
                {authMode === 'criar' && (
                  <label className="block text-sm font-semibold text-navy">Nome
                    <input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
                  </label>
                )}
                <label className="block text-sm font-semibold text-navy">E-mail
                  <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                </label>
                <label className="block text-sm font-semibold text-navy">Senha
                  <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete={authMode === 'criar' ? 'new-password' : 'current-password'} />
                </label>
                {authMode === 'criar' && terms}
                <button className="btn-primary w-full disabled:opacity-60" type="submit" disabled={busy}>
                  {busy ? 'Aguarde…' : authMode === 'criar' ? 'Criar conta e ir para o pagamento' : 'Entrar'}
                </button>
              </form>
            )}

            {!loading && checkoutOpen && session && profile?.role === 'aluno' && !enrollmentId && !needsConfirmation && (
              <div className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-card">
                <p className="text-sm text-navy/75">Aceite os termos para começar a matrícula de {courseTitle}.</p>
                {terms}
                <button type="button" disabled={busy} onClick={() => void start()} className="btn-dark">
                  Continuar para o pagamento
                </button>
              </div>
            )}

            {!loading && checkoutOpen && session && profile && profile.role !== 'aluno' && (
              <div className="mt-6 rounded-2xl bg-white p-5 shadow-card">
                <p className="text-sm text-navy/80">Você está conectado com uma conta da equipe ({profile.email}). A matrícula é feita com uma conta de aluno, com outro e-mail.</p>
                <button type="button" className="btn-dark mt-4" onClick={() => void signOut()}>Sair e usar conta de aluno</button>
              </div>
            )}

            {!loading && checkoutOpen && session && enrollmentId && alreadyPaid && (
              <div className="mt-6 rounded-2xl bg-white p-5 shadow-card">
                <h2 className="text-xl font-extrabold text-navy">{retorno ? 'Pagamento confirmado. Seu acesso está liberado!' : 'Sua matrícula já está paga e liberada.'}</h2>
                {!retorno && <p className="mt-1 text-sm text-navy/75">Não é preciso pagar de novo.</p>}
                <Link to="/aluno" className="btn-primary mt-4 w-full">Entrar na minha área do aluno</Link>
                {byStripe && <MaterialNotice />}
              </div>
            )}

            {!loading && checkoutOpen && enrollmentId && !alreadyPaid && priceLabel && methods.length > 0 && !proofSent && !(byStripe && awaitingExternal) && (
              <div className="mt-6 space-y-4">
                {installments && (
                  <div role="group" aria-label="Como você quer pagar" className="grid grid-cols-2 gap-3">
                    {([
                      ['avista', 'À vista', 'Pix ou cartão em 1x'],
                      ['parcelado', `Em até ${installments.max_installments ?? 12}x`, 'Parcelado no cartão'],
                    ] as const).map(([way, label, detail]) => (
                      <button key={way} type="button" aria-pressed={payWay === way} onClick={() => { setPayWay(way); setError('') }} className={`rounded-2xl border-2 bg-white px-3 py-3 text-left ${payWay === way ? 'border-electric shadow-card' : 'border-navy/10'}`}>
                        <span className={`flex items-center justify-between gap-2 text-lg font-extrabold ${payWay === way ? 'text-electric' : 'text-navy'}`}>
                          {label}
                          <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${payWay === way ? 'border-electric bg-electric text-white' : 'border-navy/25'}`} aria-hidden>
                            {payWay === way && <Check className="h-3 w-3" />}
                          </span>
                        </span>
                        <span className="block text-xs text-navy/70 sm:text-sm">{detail}</span>
                      </button>
                    ))}
                  </div>
                )}
                {methods.map((method) => {
                  if (method.method_type === 'stripe_checkout') {
                    return (
                      // Continua montado ao trocar de opção, para o aluno não perder o que já digitou.
                      <div key="stripe" className={installments && payWay === 'parcelado' ? 'hidden' : ''}>
                        <StripePayment enrollmentId={enrollmentId} title={courseTitle} price={priceLabel} />
                      </div>
                    )
                  }
                  if (byStripe && method.method_type === 'mercadopago_api') {
                    if (payWay !== 'parcelado') return null
                    return (
                      <div key="parcelar" className="rounded-2xl bg-white p-4 shadow-card sm:p-6">
                        <p className="text-sm text-navy/70">{courseTitle}</p>
                        <OfferPrice priceCents={priceCents} installments showTotal />
                        <InstallmentTable priceCents={priceCents} interestFree={Number(method.public_config.interest_free ?? 0)} />
                        <button type="button" disabled={busy} onClick={() => void payMercadoPago()} className="btn-primary mt-4 w-full disabled:opacity-60">
                          {busy ? 'Aguarde…' : 'Continuar para o cartão'}
                        </button>
                        <MaterialNotice />
                        <p className="mt-1 text-center text-xs text-navy/70">Você paga na página do Mercado Pago. A confirmação é automática.</p>
                      </div>
                    )
                  }
                  const pixKey = String(method.public_config.pix_key ?? '')
                  const pixName = String(method.public_config.pix_recipient_name ?? '')
                  const checkoutUrl = safeCheckoutUrl(String(method.public_config.checkout_url ?? ''))
                  const whatsapp = String(method.public_config.whatsapp_number ?? '')
                  const payMessage = checkoutWhatsAppPayMessage(courseTitle, priceCents)
                  const wa = whatsapp
                    ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(payMessage)}`
                    : getWhatsAppLink(payMessage)

                  return (
                    <div key={method.id ?? method.method_type} className="space-y-3 rounded-2xl bg-white p-4 shadow-card">
                      <p className="font-bold text-navy">{method.name}</p>
                      {method.instructions && <p className="text-sm text-navy/70">{method.instructions}</p>}
                      {method.method_type === 'mercadopago_api' && method.ready && (
                        <button type="button" disabled={busy} onClick={() => void payMercadoPago()} className="btn-touch rounded-2xl bg-electric px-5 font-bold text-white disabled:opacity-60">
                          {method.button_label || 'Pagar com Mercado Pago'}
                        </button>
                      )}
                      {method.method_type === 'pix_manual' && pixKey && pixName && (
                        <div className="space-y-2 text-sm text-navy/80">
                          <p>Pix manual para {pixName}</p>
                          <p><code className="break-all">{pixKey}</code></p>
                          {method.public_config.pix_bank ? <p>Banco: {String(method.public_config.pix_bank)}</p> : null}
                          <button type="button" onClick={() => void copyPix(pixKey)} className="btn-touch rounded-2xl border border-navy/15 px-4 font-bold text-navy">
                            {copied === pixKey ? 'Chave copiada' : 'Copiar chave Pix'}
                          </button>
                          <label className="block font-semibold text-navy">
                            Comprovante
                            <input className="mt-1 block w-full text-base" type="file" accept="image/*,.pdf" onChange={(e) => void sendPixProof(e.target.files?.[0])} />
                          </label>
                        </div>
                      )}
                      {method.method_type === 'external_link' && checkoutUrl && method.id && (
                        <div className="space-y-2 text-sm text-navy/80">
                          <p>Abrir o link ou voltar dele não aprova a matrícula. O pagamento fica pendente até a conferência da equipe.</p>
                          <button type="button" disabled={busy} onClick={() => void openExternal(method)} className="btn-touch rounded-2xl bg-electric px-5 font-bold text-white disabled:opacity-60">
                            {method.button_label || 'Pagar agora'}
                          </button>
                          {openedExternal === method.id && (
                            <>
                              <p>Pagamento registrado como pendente. A equipe confere depois.</p>
                              <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="block font-bold text-electric">Abrir o link de novo</a>
                              <label className="block font-semibold text-navy">
                                Comprovante
                                <input className="mt-1 block w-full text-base" type="file" accept="image/*,.pdf" onChange={(e) => void sendExternalProof(method, e.target.files?.[0])} />
                              </label>
                            </>
                          )}
                        </div>
                      )}
                      {method.method_type === 'whatsapp_manual' && wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-touch inline-flex items-center rounded-2xl bg-whatsapp px-5 font-bold text-white">
                          {method.button_label || 'Falar no WhatsApp'}
                        </a>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {(proofSent || awaitingExternal) && enrollmentId && !alreadyPaid && (
              <div className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-card">
                <h2 className="text-xl font-extrabold text-navy">{byStripe ? 'Aguardando a confirmação do pagamento' : 'Próximos passos'}</h2>
                <p className="text-sm text-navy/75">
                  {byStripe ? 'Esta tela muda sozinha quando o pagamento for confirmado. No cartão costuma ser na hora.' : proofSent ? 'Comprovante enviado. O pagamento continua pendente até a conferência.' : 'Pagamento por link externo registrado como pendente. Voltar do link não aprova a matrícula.'}
                </p>
                {!byStripe && <ol className="space-y-2 text-sm text-navy">
                  <li>1. Pago/Enviado</li>
                  <li>2. Conferência</li>
                  <li>3. Envio de documentos</li>
                  <li>4. Prova</li>
                </ol>}
                <p className="text-sm font-semibold text-navy">Identificador: {shortEnrollmentId(enrollmentId)}</p>
                <Link to="/aluno" className="btn-dark">Ir para Minha Área do Aluno</Link>
                {followWa && (
                  <a href={followWa} target="_blank" rel="noopener noreferrer" className="btn-primary ml-0 mt-2 w-full sm:ml-3 sm:mt-0 sm:w-auto">
                    Enviar mensagem no WhatsApp
                  </a>
                )}
              </div>
            )}

            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
          </section>
          {!paying && <div className="hidden lg:block">{summary}</div>}
        </div>
      </main>
      <footer className="border-t border-navy/10 px-4 py-6 text-sm text-navy/70">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-4">
          <span>{settings.brand_name}</span>
          <a href="/termos" target="_blank" rel="noopener noreferrer">Termos</a>
          <a href="/privacidade" target="_blank" rel="noopener noreferrer">Privacidade</a>
          <button type="button" onClick={() => setCookies(true)}>Preferências de cookies</button>
        </div>
      </footer>
    </div>
  )
}
