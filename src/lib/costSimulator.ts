export type SimulatorInput = {
  preco: number
  vendas: number
  parteCartao: number
  taxaPix: number
  taxaCartao: number
  imposto: number
  custoPorAluno: number
  anuncios: number
  vercelUsd: number
  supabaseUsd: number
  dolar: number
  outrosFixos: number
}

/** Exemplo para começar. Só as taxas e os planos vêm de fontes consultadas em 28/12/2026. */
export const EXEMPLO: SimulatorInput = {
  preco: 300,
  vendas: 10,
  parteCartao: 50,
  taxaPix: 0.99,
  taxaCartao: 4.98,
  imposto: 0,
  custoPorAluno: 0,
  anuncios: 500,
  vercelUsd: 20,
  supabaseUsd: 25,
  dolar: 5.5,
  outrosFixos: 0,
}

const limit = (value: number, max = Number.MAX_SAFE_INTEGER) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), max) : 0)

export function simulate(raw: SimulatorInput) {
  const preco = limit(raw.preco)
  const vendas = Math.floor(limit(raw.vendas))
  const cartao = limit(raw.parteCartao, 100) / 100
  const taxaMedia = (cartao * limit(raw.taxaCartao, 100) + (1 - cartao) * limit(raw.taxaPix, 100)) / 100

  const receita = preco * vendas
  const taxas = receita * taxaMedia
  const impostos = receita * (limit(raw.imposto, 100) / 100)
  const alunos = limit(raw.custoPorAluno) * vendas
  const ferramentas = (limit(raw.vercelUsd) + limit(raw.supabaseUsd)) * limit(raw.dolar)
  const anuncios = limit(raw.anuncios)
  const outros = limit(raw.outrosFixos)
  const custos = taxas + impostos + alunos + ferramentas + anuncios + outros

  const sobraPorVenda = preco * (1 - taxaMedia - limit(raw.imposto, 100) / 100) - limit(raw.custoPorAluno)
  const fixos = ferramentas + anuncios + outros
  return {
    receita, taxas, impostos, alunos, ferramentas, anuncios, outros, custos,
    lucro: receita - custos,
    sobraPorVenda,
    /** null: cada venda dá prejuízo, então vender mais não resolve. */
    vendasParaEmpatar: fixos === 0 ? 0 : sobraPorVenda > 0 ? Math.ceil(fixos / sobraPorVenda) : null,
    anuncioPorVenda: vendas > 0 ? anuncios / vendas : null,
  }
}
