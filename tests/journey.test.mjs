import assert from 'node:assert/strict'
import test from 'node:test'
import { OBJETIVOS, RECEIOS, canGoToCheckout, furthestStep, journeySource, journeyWhatsAppMessage, stageFor } from '../src/lib/journey.ts'

test('only adults who finished Fundamental reach the checkout', () => {
  assert.equal(canGoToCheckout({ situacao: 'medio', idade: 'maior' }), true)
  assert.equal(canGoToCheckout({ situacao: 'medio-incompleto', idade: 'maior' }), true)
  assert.equal(canGoToCheckout({ situacao: 'fundamental', idade: 'maior' }), false)
  assert.equal(canGoToCheckout({ situacao: 'nao-sei', idade: 'maior' }), false)
  assert.equal(canGoToCheckout({ situacao: 'medio', idade: 'menor' }), false)
  assert.equal(stageFor('nao-sei'), '')
})

test('steps cannot be skipped and minors never reach the contact form', () => {
  assert.equal(furthestStep({}), 1)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'menor', objetivo: 'emprego', receio: 'golpe' }), 2)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe' }), 5)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', salvo: true }), 6)
})

test('source fits the 40 characters stored in the database', () => {
  for (const o of OBJETIVOS) for (const r of RECEIOS) {
    const full = `percurso:${o.id}:${r.id}`
    assert.equal(journeySource({ objetivo: o.id, receio: r.id }), full)
    assert.ok(full.length <= 40)
  }
})

test('WhatsApp message carries the answers', () => {
  const text = journeyWhatsAppMessage({ nome: 'Ana ', situacao: 'fundamental', objetivo: 'emprego', receio: 'golpe' })
  assert.equal(text, 'Olá! Me chamo Ana e quero concluir meus estudos. Minha situação: Parei antes de terminar o Fundamental. Meu objetivo: um emprego melhor. Quero entender: saber se é seguro.')
})
