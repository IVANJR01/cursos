/** E-mail de aviso de contato novo, sem dependências externas, para poder ser testado fora do servidor. */

import { leadAnswers, leadOpener } from './leadAnswers.ts'

export type AlertLead = {
  id: string
  full_name: string
  phone: string
  stage_interest: string
  source: string
  created_at: string
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

/** Sem o 55 do país. O DDD 55 existe (RS), então quem decide é o tamanho do número. */
function localDigits(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits
}

export function formatPhone(phone: string) {
  const d = localDigits(phone)
  return d.length === 10 || d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : d
}

export function leadWhatsAppLink(lead: AlertLead) {
  const text = leadOpener(lead.full_name, lead.source, lead.stage_interest.trim())
  return `https://wa.me/55${localDigits(lead.phone)}?text=${encodeURIComponent(text)}`
}

export function leadEmail(lead: AlertLead, siteUrl: string) {
  const name = lead.full_name.replace(/\s+/g, ' ').trim()
  const stage = lead.stage_interest.replace(/\s+/g, ' ').trim() || 'Etapa não informada'
  const phone = formatPhone(lead.phone)
  const link = leadWhatsAppLink(lead)
  const panel = `${siteUrl.replace(/\/+$/, '')}/admin/leads`
  const origin = lead.source.startsWith('percurso') ? 'Perguntas do site' : 'Formulário do site'
  const when = new Date(lead.created_at).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short' })
  const answers = leadAnswers(lead.source, lead.stage_interest.trim())
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 16px 6px 0;color:#5b6577">${label}</td><td style="padding:6px 0;font-weight:bold">${escapeHtml(value)}</td></tr>`
  return {
    subject: `Novo contato: ${name} (${stage})`,
    text: [`Novo contato no site`, `Nome: ${name}`, `WhatsApp: ${phone}`, `Etapa: ${stage}`, `Origem: ${origin}`, `Chegou: ${when}`, ...answers.map((item) => `${item.question}: ${item.answer}`), '', `Chamar no WhatsApp: ${link}`, `Ver no painel: ${panel}`].join('\n'),
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#f3f5f9;font-family:Arial,sans-serif;color:#071426">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:24px">
<h1 style="margin:0 0 12px;font-size:20px">Novo contato no site</h1>
<table style="border-collapse:collapse;font-size:16px">${row('Nome', name)}${row('WhatsApp', phone)}${row('Etapa', stage)}${row('Origem', origin)}${row('Chegou', when)}${answers.map((item) => row(item.question, item.answer)).join('')}</table>
<a href="${escapeHtml(link)}" style="display:block;margin:20px 0 12px;padding:16px;border-radius:12px;background:#128c4a;color:#fff;text-align:center;text-decoration:none;font-size:17px;font-weight:bold">Chamar no WhatsApp</a>
<a href="${escapeHtml(panel)}" style="display:block;text-align:center;color:#1769ff;font-size:14px">Ver no painel</a>
</div></body></html>`,
  }
}

/** Devolve 'enviado' ou o motivo da falha. Tenta de novo uma vez; a chave evita e-mail em dobro. */
export async function sendLeadEmail(
  lead: AlertLead,
  config: { apiKey: string; to: string; from: string; siteUrl: string },
  request: typeof fetch = fetch,
): Promise<string> {
  let result = ''
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await request('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `lead-${lead.id}` },
        body: JSON.stringify({ from: config.from, to: [config.to], ...leadEmail(lead, config.siteUrl) }),
        signal: AbortSignal.timeout(8000),
      })
      if (response.ok) return 'enviado'
      result = `falhou: resend ${response.status}`
      if (response.status < 500 && response.status !== 429) return result
    } catch {
      result = 'falhou: sem resposta do resend'
    }
  }
  return result
}
