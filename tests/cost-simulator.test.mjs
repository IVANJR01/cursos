import assert from 'node:assert/strict'
import test from 'node:test'
import { EXEMPLO, simulate } from '../src/lib/costSimulator.ts'

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} != ${b}`)

test('monthly result subtracts every cost', () => {
  const r = simulate({ ...EXEMPLO, imposto: 10, custoPorAluno: 50, outrosFixos: 100 })
  near(r.receita, 3000)
  near(r.taxas, 89.55)
  near(r.impostos, 300)
  near(r.alunos, 500)
  near(r.ferramentas, 247.5)
  near(r.lucro, 3000 - 89.55 - 300 - 500 - 247.5 - 500 - 100)
})

test('break-even is the first sale count that does not lose money', () => {
  const n = simulate(EXEMPLO).vendasParaEmpatar
  assert.equal(n, 3)
  assert.ok(simulate({ ...EXEMPLO, vendas: n }).lucro >= 0)
  assert.ok(simulate({ ...EXEMPLO, vendas: n - 1 }).lucro < 0)
})

test('selling below cost has no break-even and bad input never yields NaN', () => {
  assert.equal(simulate({ ...EXEMPLO, custoPorAluno: 400 }).vendasParaEmpatar, null)
  const r = simulate({ ...EXEMPLO, preco: NaN, vendas: -3, dolar: Infinity })
  assert.equal(r.receita, 0)
  assert.ok(Number.isFinite(r.lucro))
  assert.equal(r.anuncioPorVenda, null)
})
