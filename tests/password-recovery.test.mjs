import assert from 'node:assert/strict'
import test from 'node:test'
import { newPasswordError, readRecoveryLink, updatePasswordErrorMessage } from '../src/lib/passwordRecovery.ts'
import { certificateStatusLabel, paymentStatusLabel } from '../src/lib/statusLabels.ts'

test('recovery link is recognized on any page', () => {
  assert.equal(readRecoveryLink('#access_token=abc&refresh_token=d&type=recovery', '/recuperar-senha'), 'valid')
  assert.equal(readRecoveryLink('#access_token=abc&refresh_token=d&type=recovery', '/'), 'valid')
})

test('signup confirmation and anchors are not a recovery', () => {
  assert.equal(readRecoveryLink('#access_token=abc&type=signup', '/entrar'), null)
  assert.equal(readRecoveryLink('#type=recovery', '/recuperar-senha'), null)
  assert.equal(readRecoveryLink('#faq', '/'), null)
  assert.equal(readRecoveryLink('', '/recuperar-senha'), null)
})

test('expired link asks for a new one', () => {
  const hash = '#error=access_denied&error_code=otp_expired'
  assert.equal(readRecoveryLink(hash, '/recuperar-senha'), 'expired')
  assert.equal(readRecoveryLink(hash, '/entrar'), null)
})

test('new password needs 8 characters and a matching confirmation', () => {
  assert.match(newPasswordError('1234567', '1234567') ?? '', /8 caracteres/)
  assert.match(newPasswordError('12345678', '12345679') ?? '', /não são iguais/)
  assert.equal(newPasswordError('12345678', '12345678'), null)
  assert.match(updatePasswordErrorMessage('same_password'), /diferente/)
})

test('student never sees internal status codes', () => {
  assert.equal(certificateStatusLabel('not_started'), 'Ainda não iniciado')
  assert.equal(certificateStatusLabel('Emitido'), 'Emitido')
  assert.equal(paymentStatusLabel('pendente', false), 'Aguardando pagamento')
  assert.equal(paymentStatusLabel('pendente', true), 'Em conferência')
  assert.equal(paymentStatusLabel('confirmado'), 'Pagamento confirmado')
})
