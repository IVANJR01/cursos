import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { installmentPlan, interestFree, keyKind, preferenceParams, validMpSignature } from '../supabase/functions/_shared/mercadopago.ts'

const base = { paymentId: 'p1', amountCents: 55000, title: 'Curso', email: 'a@b.c', siteUrl: 'https://site.test', supabaseUrl: 'https://banco.test', slug: 'curso' }

test('installment request is credit card only, up to 12x, with the full price', () => {
  const params = preferenceParams({ ...base, creditOnly: true })
  assert.equal(params.items[0].unit_price, 550)
  assert.equal(params.external_reference, 'p1')
  assert.equal(params.payment_methods.installments, 12)
  const excluded = params.payment_methods.excluded_payment_types.map((t) => t.id)
  assert.ok(excluded.includes('ticket') && excluded.includes('bank_transfer') && !excluded.includes('credit_card'))
  assert.equal(params.back_urls.failure, 'https://site.test/matricula/curso?retorno=falha')
  assert.equal(preferenceParams({ ...base, creditOnly: false }).payment_methods, undefined)
})

test('installment table keeps the values Mercado Pago sends', () => {
  const plan = installmentPlan([{ payer_costs: [
    { installments: 2, installment_rate: 0, installment_amount: 275, total_amount: 550 },
    { installments: 1, installment_rate: 0, installment_amount: 550, total_amount: 550 },
    { installments: 12, installment_rate: 20, installment_amount: 55, total_amount: 660 },
    { installments: 18, installment_rate: 30, installment_amount: 40, total_amount: 720 },
    { installments: 3, installment_rate: 9 },
  ] }])
  assert.deepEqual(plan.map((item) => [item.count, item.amount, item.total, item.free]), [[1, 550, 550, true], [2, 275, 550, true], [12, 55, 660, false]])
  assert.deepEqual(installmentPlan({ message: 'erro' }), [])
})

test('interest-free limit comes from the account costs', () => {
  const costs = (rates) => [{ payer_costs: rates.map((installment_rate, i) => ({ installments: i + 1, installment_rate })) }]
  assert.equal(interestFree(costs([0, 0, 9.5])), 2)
  assert.equal(interestFree(costs([0, 5, 9.5])), 1)
  assert.equal(interestFree({ message: 'erro' }), 0)
})

test('webhook signature rejects changes and missing secret', async () => {
  const v1 = createHmac('sha256', 's').update('id:abc1;request-id:r1;ts:10;').digest('hex')
  assert.equal(await validMpSignature(`ts=10,v1=${v1}`, 'r1', 'ABC1', 's'), true)
  assert.equal(await validMpSignature(`ts=10,v1=${v1}`, 'r1', 'abc2', 's'), false)
  assert.equal(await validMpSignature(`ts=10,v1=${v1}`, 'r1', 'ABC1', ''), false)
  assert.equal(await validMpSignature('', 'r1', 'ABC1', 's'), false)
})

test('public key is told apart from the access token', () => {
  assert.equal(keyKind('APP_USR-01234567-89ab-cdef-0123-456789abcdef'), 'public_key')
  assert.equal(keyKind(' APP_USR-1234567890123456-122915-0123456789abcdef0123456789abcdef-123456789 '), 'access_token')
  assert.equal(keyKind(''), 'vazia')
  assert.equal(keyKind('abc'), 'desconhecida')
})
