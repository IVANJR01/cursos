import assert from 'node:assert/strict'
import test from 'node:test'
import { OBJETIVOS, PREPAROS, RECEIOS, VALORES, canGoToCheckout, furthestStep, journeySource, journeyWhatsAppMessage, showsValues, stageFor, stepAfter, stepBefore } from '../src/lib/journey.ts'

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
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', preparo: 'pronto' }), 7)
  assert.equal(furthestStep({ situacao: 'medio', idade: 'maior', objetivo: 'emprego', receio: 'golpe', preparo: 'pronto', salvo: true }), 8)
})

test('values only show for Médio adults and only when both prices are set', () => {
  const adult = { situacao: 'medio', idade: 'maior' }
  const set = { pronto: 100, estudar: 200 }
  assert.equal(showsValues(adult, set), true)
  assert.equal(showsValues({ ...adult, situacao: 'fundamental' }, set), false)
  assert.equal(showsValues({ ...adult, situacao: 'nao-sei' }, set), false)
  assert.equal(showsValues(adult, { pronto: 100, estudar: 0 }), false)
  assert.equal(stepAfter(5, adult, true), 6)
  assert.equal(stepAfter(5, adult, false), 7)
  assert.equal(stepAfter(6, { ...adult, salvo: true }, true), 8)
  assert.equal(stepBefore(7, false), 5)
  assert.equal(stepBefore(7, true), 6)
})

test('every path offered goes through the exam', () => {
  assert.deepEqual(PREPAROS.map((x) => x.id), [...Object.keys(VALORES), 'nao-sei'])
  for (const p of PREPAROS.filter((x) => x.id in VALORES)) assert.match(`${p.label} ${p.hint}`, /prova/)
})

test('source fits the 40 characters stored in the database', () => {
  for (const o of OBJETIVOS) for (const r of RECEIOS) for (const p of PREPAROS) {
    const full = `percurso:${o.id}:${r.id}:${p.id}`
    assert.equal(journeySource({ objetivo: o.id, receio: r.id, preparo: p.id }), full)
    assert.ok(full.length <= 40)
  }
})

test('WhatsApp message carries the answers', () => {
  const text = journeyWhatsAppMessage({ nome: 'Ana ', situacao: 'fundamental', objetivo: 'emprego', receio: 'golpe', preparo: 'estudar' })
  assert.equal(text, 'Olá! Me chamo Ana e quero concluir meus estudos. Minha situação: Parei antes de terminar o Fundamental. Meu objetivo: um emprego melhor. Quero entender: saber se é seguro. Sobre a prova: quero ajuda para me preparar e passar.')
})
