import assert from 'node:assert/strict'
import test from 'node:test'
import { checkoutDisplayOpen, checkoutUnlocked } from '../src/lib/checkout.ts'
import { publicConfigHasSecretKeys, safeCheckoutUrl } from '../src/lib/safeContent.ts'

test('checkout URLs accept only https and reject javascript and http', () => {
  assert.equal(safeCheckoutUrl('https://pay.example.com/checkout/abc'), 'https://pay.example.com/checkout/abc')
  assert.equal(safeCheckoutUrl('http://pay.example.com/checkout/abc'), null)
  assert.equal(safeCheckoutUrl('javascript:alert(1)'), null)
  assert.equal(safeCheckoutUrl('  javascript:alert(1)'), null)
  assert.equal(safeCheckoutUrl('https://user:pass@pay.example.com/x'), null)
})

test('public_config rejects secret field names', () => {
  assert.equal(publicConfigHasSecretKeys({ checkout_url: 'https://pay.example.com' }), false)
  assert.equal(publicConfigHasSecretKeys({ pix_key: 'escola@exemplo.com', pix_recipient_name: 'Escola' }), false)
  assert.equal(publicConfigHasSecretKeys({ access_token: 'x' }), true)
  assert.equal(publicConfigHasSecretKeys({ api_key: 'x' }), true)
  assert.equal(publicConfigHasSecretKeys({ secret_key: 'x' }), true)
  assert.equal(publicConfigHasSecretKeys({ webhook_secret: 'x' }), true)
  assert.equal(publicConfigHasSecretKeys({ client_secret: 'x' }), true)
  assert.equal(publicConfigHasSecretKeys({ nested: { service_role: 'x' } }), true)
  assert.equal(publicConfigHasSecretKeys({ private_key: 'x' }), true)
})

test('checkout stays hidden for R$ 0,00 or an empty method list', () => {
  assert.equal(checkoutUnlocked(true, 0), false)
  assert.equal(checkoutDisplayOpen(0, [{ id: '1' }]), false)
  assert.equal(checkoutDisplayOpen(19900, []), false)
  assert.equal(checkoutDisplayOpen(-10, [{ id: '1' }]), false)
  assert.equal(checkoutDisplayOpen(19900, [{ id: '1' }]), true)
})
