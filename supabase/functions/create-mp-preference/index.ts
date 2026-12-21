import { corsHeaders } from '../_shared/cors.ts'
import { serviceClient, userClient } from '../_shared/admin.ts'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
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
  if (!enrollmentId) return json({ error: 'Matrícula obrigatória' }, 400)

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
  const { data: course } = await admin.from('courses').select('slug, title').eq('id', enrollment.course_id).maybeSingle()
  const { data: settings } = await admin.from('site_settings').select('mercadopago_ready').eq('id', 1).maybeSingle()

  if (!offer?.active || !settings?.mercadopago_ready) return json({ error: 'Checkout indisponível' }, 409)
  if (!offer.price_cents || offer.price_cents <= 0) return json({ error: 'Preço não configurado' }, 409)

  const accessToken = Deno.env.get('MP_ACCESS_TOKEN') ?? ''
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

  const slug = course?.slug ?? ''
  const preferenceResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [{
        title: course?.title ?? offer.title,
        quantity: 1,
        unit_price: offer.price_cents / 100,
        currency_id: offer.currency || 'BRL',
      }],
      external_reference: paymentId,
      notification_url: `${supabaseUrl}/functions/v1/mp-webhook`,
      back_urls: {
        success: `${siteUrl}/matricula/${slug}?retorno=sucesso`,
        failure: `${siteUrl}/matricula/${slug}?retorno=falha`,
        pending: `${siteUrl}/matricula/${slug}?retorno=pendente`,
      },
      auto_return: 'approved',
    }),
  })

  if (!preferenceResponse.ok) return json({ error: 'Mercado Pago recusou a preferência' }, 502)
  const preference = await preferenceResponse.json()
  const checkoutUrl = preference.init_point || preference.sandbox_init_point
  if (!checkoutUrl || !preference.id) return json({ error: 'Preferência sem link de pagamento' }, 502)

  await admin.from('payments').update({ mp_preference_id: String(preference.id) }).eq('id', paymentId)

  return json({ checkout_url: checkoutUrl, payment_id: paymentId })
})
