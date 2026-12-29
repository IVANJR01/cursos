import assert from 'node:assert/strict'
import test from 'node:test'
import { certificateOptions, centsToReais, paymentNeedsReview, reaisToCents, setupTasks } from '../src/lib/adminPanel.ts'

test('price typed in reais becomes cents, and bad text is refused', () => {
  for (const [text, cents] of [['297', 29700], ['297,5', 29750], ['1.297,50', 129750], ['R$ 1.500', 150000], ['0', 0]]) assert.equal(reaisToCents(text), cents, text)
  for (const text of ['', '297.50', '1.29', '-5', 'abc', '1,234', '99999999999']) assert.equal(reaisToCents(text), null, text)
  assert.equal(reaisToCents(centsToReais(129750)), 129750)
})

test('only payments waiting for a human decision enter the queue', () => {
  const pay = (status, provider, proof = '') => paymentNeedsReview({ status, provider, proof_storage_path: proof })
  assert.equal(pay('pendente', 'pix_manual', 'a/b.png'), true)
  assert.equal(pay('pendente', 'pix_manual'), false)
  assert.equal(pay('pendente', 'external_link'), true)
  assert.equal(pay('pendente', 'mercadopago', 'x'), false)
  assert.equal(pay('confirmado', 'pix_manual', 'a/b.png'), false)
})

test('certificate status written before stays available', () => {
  assert.equal(certificateOptions('not_started').length, 3)
  assert.ok(certificateOptions('Entregue em mãos').includes('Entregue em mãos'))
})

test('setup list marks only what is really filled', () => {
  const open = setupTasks({ whatsapp: ' ', institutionComplete: false, pricedOffers: 0, activeMethods: 0, hasExamUrl: false })
  assert.equal(open.filter((item) => item.done).length, 0)
  const done = setupTasks({ whatsapp: '88999999999', institutionComplete: true, pricedOffers: 1, activeMethods: 1, hasExamUrl: true })
  assert.ok(done.every((item) => item.done))
})
