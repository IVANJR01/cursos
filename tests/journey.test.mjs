import assert from 'node:assert/strict'
import test from 'node:test'
import { OBJETIVOS, PREPAROS, RECEIOS, canGoToCheckout, furthestStep, journeySource, journeyWhatsAppMessage, stageFor } from '../src/lib/journey.ts'

test('only adults reach the checkout, and Fundamental only when the course covers it', () => {
  for (const covers of [true, false]) {
    assert.equal(canGoToCheckout({ situacao: 'medio', idade: 'maior' }, covers), true)
    assert.equal(canGoToCheckout({ situacao: 'medio-incompleto', idade: 'maior' }, covers), true)
    assert.equal(canGoToCheckout({ situacao: 'fundamental', idade: 'maior' }, covers), covers)
    assert.equal(canGoToCheckout({ situacao: 'nao-sei', idade: 'maior' }, covers), covers)
    assert.equal(canGoToCheckout({ situacao: 'fundamental', idade: 'menor' }, covers), false)
    assert.equal(canGoToCheckout({ situacao: 'medio', idade: 'menor' }, covers), false)
  }
  assert.equal(canGoToCheckout({ idade: 'maior' }, true), false)
  assert.equal(stageFor('nao-sei'), '')
})

test('steps cannot be skipped and minors never reach the contact form', () => {
  assert.equal(furthestStep({}), 1)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'menor', objetivo: 'emprego', receio: 'golpe' }), 2)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe' }), 5)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', salvo: true }), 5)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', preparo: 'prova' }), 6)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', preparo: 'prova', salvo: true }), 7)
})

test('source fits the 40 characters stored in the database', () => {
  for (const o of OBJETIVOS) for (const r of RECEIOS) for (const p of PREPAROS) {
    const full = `percurso:${o.id}:${r.id}:${p.id}`
    assert.equal(journeySource({ objetivo: o.id, receio: r.id, preparo: p.id }), full)
    assert.ok(full.length <= 40)
  }
})

test('WhatsApp message carries the answers', () => {
  const text = journeyWhatsAppMessage({ nome: 'Ana ', situacao: 'fundamental', objetivo: 'emprego', receio: 'golpe', preparo: 'preparar' })
  assert.equal(text, 'Olá! Me chamo Ana e quero concluir meus estudos. Minha situação: Parei antes de terminar o Fundamental. Meu objetivo: um emprego melhor. Quero entender: saber se é seguro. Sobre a prova: não me sinto preparado.')
})
