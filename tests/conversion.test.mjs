import assert from 'node:assert/strict'
import test from 'node:test'
import { checkoutDisplayOpen, enrollmentCta, formatOfferPrice } from '../src/lib/checkout.ts'
import { adminWhatsAppMessages, expressLeadWhatsAppMessage } from '../src/lib/conversion.ts'
import { isValidWhatsApp, maskWhatsApp } from '../src/lib/validators.ts'

test('Brazilian WhatsApp mask formats (DD) 9XXXX-XXXX', () => {
  assert.equal(maskWhatsApp('85991234567'), '(85) 99123-4567')
  assert.equal(maskWhatsApp('85'), '(85')
  assert.equal(maskWhatsApp('(85) 9912'), '(85) 9912')
  assert.equal(isValidWhatsApp('(85) 99123-4567'), true)
  assert.equal(isValidWhatsApp('(85) 9123-4567'), false)
  assert.equal(isValidWhatsApp('123'), false)
})

test('express WhatsApp message uses the saved name and stage', () => {
  assert.equal(
    expressLeadWhatsAppMessage('Ana Souza', 'Ensino Médio'),
    'Olá! Me chamo Ana Souza, tenho interesse no Ensino Médio e gostaria de concluir minha matrícula.',
  )
})

test('CTA goes to checkout only with positive price and an active method', () => {
  assert.equal(enrollmentCta(19900, 1), 'checkout')
  assert.equal(enrollmentCta(0, 1), 'lead')
  assert.equal(enrollmentCta(-10, 2), 'lead')
  assert.equal(enrollmentCta(19900, 0), 'lead')
  assert.equal(checkoutDisplayOpen(19900, []), false)
})

test('price label never shows R$ 0,00', () => {
  assert.equal(formatOfferPrice(0), null)
  assert.equal(formatOfferPrice(-100), null)
  assert.equal(formatOfferPrice(Number.NaN), null)
  const label = formatOfferPrice(19900)
  assert.equal(typeof label, 'string')
  assert.notEqual(label, 'R$ 0,00')
  assert.match(label ?? '', /199,00/)
})

test('admin WhatsApp templates stay factual', () => {
  const messages = adminWhatsAppMessages({
    name: 'Ana',
    stage: 'Ensino Médio',
    courseTitle: 'Ensino Médio',
    enrollmentId: '123e4567-e89b-12d3-a456-426614174000',
    rejectionReason: 'Arquivo ilegível',
  })
  assert.equal(messages.length, 4)
  assert.match(messages[0].text, /Recebemos seu contato/)
  assert.match(messages[1].text, /pagamento/)
  assert.match(messages[2].text, /documentos/)
  assert.match(messages[3].text, /Arquivo ilegível/)
})
