import { serviceClient } from '../_shared/admin.ts'
import { sendLeadEmail, type AlertLead } from '../_shared/leadAlert.ts'

// Chamada pelo banco a cada contato novo. Não precisa de senha: só aceita o id de um contato recente,
// avisa uma única vez e nunca devolve os dados da pessoa.
Deno.serve(async (req) => {
  const apiKey = (Deno.env.get('RESEND_API_KEY') ?? '').trim()
  const to = (Deno.env.get('LEAD_ALERT_EMAIL') ?? '').trim()
  const ready = Boolean(apiKey && to)
  if (req.method === 'GET') return Response.json({ ready })
  if (req.method !== 'POST') return new Response('method', { status: 405 })
  if (!ready) return new Response('not configured', { status: 503 })

  let leadId = ''
  try {
    leadId = String((await req.json()).lead_id ?? '')
  } catch {
    leadId = ''
  }
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(leadId)) return new Response('invalid', { status: 400 })

  const admin = serviceClient()
  const { data, error } = await admin.rpc('claim_lead_alert', { p_lead_id: leadId })
  if (error) return new Response('claim failed', { status: 500 })
  if (!data) return new Response('ignored', { status: 200 })

  const result = await sendLeadEmail(data as AlertLead, {
    apiKey,
    to,
    from: Deno.env.get('LEAD_ALERT_FROM') || '3M CURSOS <onboarding@resend.dev>',
    siteUrl: Deno.env.get('SITE_URL') || 'https://3mcursos-eja.vercel.app',
  })
  await admin.rpc('finish_lead_alert', { p_lead_id: leadId, p_result: result })
  return new Response(result === 'enviado' ? 'ok' : 'send failed', { status: result === 'enviado' ? 200 : 502 })
})
