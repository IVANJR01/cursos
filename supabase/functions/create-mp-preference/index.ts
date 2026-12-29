import { corsHeaders } from '../_shared/cors.ts'
import { serviceClient, userClient } from '../_shared/admin.ts'
import { installmentPlan, interestFree, keyKind, preferenceParams } from '../_shared/mercadopago.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const accessToken = (Deno.env.get('MP_ACCESS_TOKEN') ?? '').trim()
  // Tabela pública de parcelas do preparatório, com o preço que está valendo no banco.
  if (req.method === 'GET' && new URL(req.url).searchParams.has('parcelas')) {
    const { data: offer } = await serviceClient()
      .from('offers')
      .select('price_cents, courses!inner(is_exam_prep, published)')
      .eq('active', true)
      .eq('courses.is_exam_prep', true)
      .eq('courses.published', true)
      .limit(1)
      .maybeSingle()
    const cents = offer?.price_cents ?? 0
    if (!accessToken || cents <= 0) return json({ price_cents: cents, installments: [] })
    const costs = await fetch(`https://api.mercadopago.com/v1/payment_methods/installments?amount=${cents / 100}&payment_method_id=visa`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    return json({ price_cents: cents, installments: costs.ok ? installmentPlan(await costs.json().catch(() => null)) : [] })
  }
  // Só para conferir a configuração sem entrar na conta: a chave funciona? quantas parcelas saem sem juros?
  if (req.method === 'GET') {
    const key = keyKind(accessToken)
    const webhook = Boolean(Deno.env.get('MP_WEBHOOK_SECRET'))
    if (!accessToken) return json({ ready: false, key, webhook, interest_free: 0 })
    const headers = { Authorization: `Bearer ${accessToken}` }
    const [account, costs] = await Promise.all([
      fetch('https://api.mercadopago.com/users/me', { headers }),
      fetch('https://api.mercadopago.com/v1/payment_methods/installments?amount=550&payment_method_id=visa', { headers }),
    ])
    // A situação da conta vai só para o registro do servidor. A resposta pública não diz nada sobre ela.
    const info = await account.json().catch(() => null)
    console.log('Situação da conta', JSON.stringify({ http: account.status, site: info?.site_id, type: info?.user_type, tags: info?.tags, status: info?.status }))
    return json({
      ready: account.ok,
      key,
      test: accessToken.startsWith('TEST-'),
      webhook,
      interest_free: costs.ok ? interestFree(await costs.json().catch(() => null)) : 0,
    })
  }
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)

  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Não autenticado' }, 401)

  const userClientScoped = userClient(authHeader)
  const { data: userData, error: userError } = await userClientScoped.auth.getUser(token)
  const user = userData.user
  if (userError || !user) return json({ error: 'Não autenticado' }, 401)

  let enrollmentId = ''
  try {
    const body = await req.json()
    enrollmentId = String(body?.enrollment_id ?? '')
  } catch {
    return json({ error: 'Pedido inválido' }, 400)
  }
  if (!/^[0-9a-f-]{36}$/i.test(enrollmentId)) return json({ error: 'Matrícula obrigatória' }, 400)

  const admin = serviceClient()
  const { data: enrollment } = await admin
    .from('enrollments')
    .select('id, profile_id, offer_id, course_id, status')
    .eq('id', enrollmentId)
    .maybeSingle()

  if (!enrollment || enrollment.profile_id !== user.id) return json({ error: 'Sem permissão' }, 403)

  const { data: profile } = await admin
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .maybeSingle()
  if (!profile?.is_active || profile.role !== 'aluno') return json({ error: 'Sem permissão' }, 403)
  if (['ativa', 'concluida', 'cancelada'].includes(enrollment.status)) {
    return json({ error: 'Esta matrícula não aceita novo pagamento' }, 409)
  }

  const { data: offer } = await admin
    .from('offers')
    .select('id, title, price_cents, currency, active, course_id')
    .eq('id', enrollment.offer_id)
    .maybeSingle()
  const { data: course } = await admin.from('courses').select('slug, title, published, is_exam_prep').eq('id', enrollment.course_id).maybeSingle()
  const { data: settings } = await admin.from('site_settings').select('mercadopago_ready, mercadopago_prep_ready').eq('id', 1).maybeSingle()

  // O preparatório tem chave própria: ligar o parcelamento dele não abre a venda dos outros cursos.
  const open = course?.is_exam_prep ? settings?.mercadopago_prep_ready : settings?.mercadopago_ready
  if (!offer?.active || !course?.published || !open) return json({ error: 'Checkout indisponível' }, 409)
  if (!offer.price_cents || offer.price_cents <= 0) return json({ error: 'Preço não configurado' }, 409)

  const siteUrl = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '')
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '')
  if (!accessToken || !siteUrl || !supabaseUrl) return json({ error: 'Pagamento ainda não configurado' }, 503)

  const { data: existing } = await admin
    .from('payments')
    .select('id')
    .eq('enrollment_id', enrollment.id)
    .eq('provider', 'mercadopago')
    .eq('status', 'pendente')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  let paymentId = existing?.id as string | undefined
  if (!paymentId) {
    const { data: created, error: insertError } = await admin
      .from('payments')
      .insert({
        enrollment_id: enrollment.id,
        profile_id: user.id,
        method: 'cartao',
        amount_cents: offer.price_cents,
        status: 'pendente',
        provider: 'mercadopago',
        external_reference: '',
      })
      .select('id')
      .single()
    if (insertError || !created) return json({ error: 'Não foi possível registrar o pagamento' }, 500)
    paymentId = created.id
  }
  await admin.from('payments').update({ amount_cents: offer.price_cents, external_reference: paymentId }).eq('id', paymentId)

  const preferenceResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(preferenceParams({
      paymentId: paymentId as string,
      amountCents: offer.price_cents,
      title: course.title ?? offer.title,
      email: user.email ?? '',
      siteUrl,
      supabaseUrl,
      slug: course.slug,
      creditOnly: Boolean(course.is_exam_prep),
    })),
  })

  if (!preferenceResponse.ok) {
    console.error('Preferência recusada', preferenceResponse.status, await preferenceResponse.text())
    return json({ error: 'Mercado Pago recusou a preferência' }, 502)
  }
  const preference = await preferenceResponse.json()
  const checkoutUrl = preference.init_point || preference.sandbox_init_point
  if (!checkoutUrl || !preference.id) return json({ error: 'Preferência sem link de pagamento' }, 502)

  await admin.from('payments').update({ mp_preference_id: String(preference.id) }).eq('id', paymentId)

  return json({ checkout_url: checkoutUrl, payment_id: paymentId })
})
