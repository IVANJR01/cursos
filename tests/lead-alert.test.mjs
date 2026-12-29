import assert from 'node:assert/strict'
import test from 'node:test'
import { formatPhone, leadEmail, leadWhatsAppLink, sendLeadEmail } from '../supabase/functions/_shared/leadAlert.ts'

const lead = { id: 'l1', full_name: 'Maria <b>Silva</b>', phone: '88999998888', stage_interest: 'Ensino Médio', source: 'percurso:emprego', created_at: '2026-12-29T17:42:00Z' }
const config = { apiKey: 'k', to: 'dono@teste.local', from: 'a@b.c', siteUrl: 'https://site.test/' }

test('the WhatsApp link always carries the country code once', () => {
  assert.match(leadWhatsAppLink(lead), /^https:\/\/wa\.me\/5588999998888\?text=/)
  assert.match(leadWhatsAppLink({ ...lead, phone: '5588999998888' }), /me\/5588999998888\?/)
  // DDD 55, do Rio Grande do Sul.
  assert.match(leadWhatsAppLink({ ...lead, phone: '55999998888' }), /me\/5555999998888\?/)
  assert.equal(formatPhone('5588999998888'), '(88) 99999-8888')
})

test('the e-mail shows the contact and escapes what the visitor typed', () => {
  const mail = leadEmail(lead, config.siteUrl)
  assert.ok(!mail.html.includes('<b>'))
  assert.ok(mail.html.includes('(88) 99999-8888') && mail.html.includes('https://site.test/admin/leads'))
  assert.ok(mail.text.includes('14:42') && mail.html.includes('Um emprego melhor'))
  assert.ok(!leadEmail({ ...lead, full_name: 'Ana\nBcc: x' }, '').subject.includes('\n'))
})

test('sending retries a server failure once, with the same key, and not a refusal', async () => {
  const calls = []
  const answer = (...statuses) => async (url, init) => {
    calls.push(init)
    return new Response('{}', { status: statuses.shift() })
  }
  assert.equal(await sendLeadEmail(lead, config, answer(500, 200)), 'enviado')
  assert.equal(calls.length, 2)
  assert.equal(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key'])
  assert.deepEqual(JSON.parse(calls[0].body).to, ['dono@teste.local'])
  calls.length = 0
  assert.equal(await sendLeadEmail(lead, config, answer(403)), 'falhou: resend 403')
  assert.equal(calls.length, 1)
})
