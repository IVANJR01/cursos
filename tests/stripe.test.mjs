import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { checkoutParams, matchingPublicKey, sessionResult, stripeKeyAllowed, toForm, validStripeSignature } from '../supabase/functions/_shared/stripe.ts'

test('live key needs an explicit release', () => {
  assert.equal(stripeKeyAllowed('sk_test_x', false), true)
  assert.equal(stripeKeyAllowed('sk_live_x', false), false)
  assert.equal(stripeKeyAllowed('sk_live_x', true), true)
  assert.equal(stripeKeyAllowed('pk_test_x', true), false)
  assert.equal(stripeKeyAllowed('', true), false)
})

test('checkout request carries price, reference and return address', () => {
  const form = toForm(checkoutParams({ paymentId: 'p1', enrollmentId: 'e1', amountCents: 55000, title: 'Preparatório', email: '', siteUrl: 'https://site.test', slug: 'x' }))
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '55000')
  assert.equal(form.get('line_items[0][price_data][currency]'), 'brl')
  assert.equal(form.get('metadata[payment_id]'), 'p1')
  assert.equal(form.get('payment_intent_data[metadata][payment_id]'), 'p1')
  assert.equal(form.get('success_url'), 'https://site.test/matricula/x?retorno=sucesso')
  assert.equal(form.has('customer_email'), false)
})

test('on-site form uses a return address and no hosted-page fields', () => {
  const form = toForm(checkoutParams({ paymentId: 'p1', enrollmentId: 'e1', amountCents: 55000, title: 'Preparatório', email: 'a@b.test', siteUrl: 'https://site.test', slug: 'x', onSite: true }))
  assert.equal(form.get('ui_mode'), 'elements')
  assert.equal(form.get('return_url'), 'https://site.test/matricula/x?retorno=sucesso')
  for (const field of ['success_url', 'cancel_url', 'locale']) assert.equal(form.has(field), false)
})

test('public key must match the secret key account and mode', () => {
  const account = '51AbCdEfGhIjKlMn'
  assert.equal(matchingPublicKey(` pk_live_${account}xyz `, `sk_live_${account}abc`), `pk_live_${account}xyz`)
  assert.equal(matchingPublicKey(`pk_live_${account}xyz`, `rk_live_${account}abc`), `pk_live_${account}xyz`)
  assert.equal(matchingPublicKey(`pk_test_${account}xyz`, `sk_live_${account}abc`), '')
  assert.equal(matchingPublicKey(`pk_live_51ZzZzZzZzZzZzZzxyz`, `sk_live_${account}abc`), '')
  assert.equal(matchingPublicKey(`sk_live_${account}abc`, `sk_live_${account}abc`), '')
  assert.equal(matchingPublicKey('', `sk_live_${account}abc`), '')
})

test('only a paid session confirms; unpaid Pix or boleto waits', () => {
  assert.equal(sessionResult({ id: 'cs', status: 'complete', payment_status: 'paid' }), 'paid')
  assert.equal(sessionResult({ id: 'cs', status: 'complete', payment_status: 'unpaid' }, 'checkout.session.completed'), 'pending')
  assert.equal(sessionResult({ id: 'cs', status: 'complete', payment_status: 'unpaid' }, 'checkout.session.async_payment_failed'), 'failed')
  assert.equal(sessionResult({ id: 'cs', status: 'complete', payment_status: 'paid' }, 'checkout.session.async_payment_failed'), 'paid')
  assert.equal(sessionResult({ id: 'cs', status: 'expired', payment_status: 'unpaid' }), 'failed')
})

test('webhook signature rejects changes, old notices and wrong secrets', async () => {
  const body = '{"id":"evt_1"}'
  const sign = (secret, t) => createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')
  const header = `t=1000,v1=${'0'.repeat(64)},v1=${sign('segredo', 1000)}`
  assert.equal(await validStripeSignature(body, header, 'segredo', 1100), true)
  assert.equal(await validStripeSignature(`${body} `, header, 'segredo', 1100), false)
  assert.equal(await validStripeSignature(body, header, 'segredo', 1400), false)
  assert.equal(await validStripeSignature(body, header, 'outro', 1100), false)
  assert.equal(await validStripeSignature(body, '', 'segredo', 1100), false)
  assert.equal(await validStripeSignature(body, header, '', 1100), false)
})
