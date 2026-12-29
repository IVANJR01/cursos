import { useEffect, useState } from 'react'
import { EXEMPLO, simulate, type SimulatorInput } from '../../lib/costSimulator'
import { AdminShell } from './AdminShell'

const STORAGE_KEY = 'tse-simulador-custos'

type Field = { key: keyof SimulatorInput; label: string; unit: string; help?: string }

const sections: Array<{ title: string; fields: Field[] }> = [
  { title: 'Venda', fields: [
    { key: 'preco', label: 'Preço por aluno', unit: 'R$' },
    { key: 'vendas', label: 'Vendas por mês', unit: 'alunos' },
    { key: 'parteCartao', label: 'Pagam no cartão', unit: '%', help: 'O restante entra como Pix.' },
  ] },
  { title: 'Descontos de cada venda', fields: [
    { key: 'taxaPix', label: 'Taxa do Pix', unit: '%', help: 'Use 0 se o Pix cair direto na sua conta sem tarifa.' },
    { key: 'taxaCartao', label: 'Taxa do cartão à vista', unit: '%', help: 'Parcelado costuma ter taxa maior.' },
    { key: 'imposto', label: 'Impostos', unit: '%', help: 'Pergunte ao seu contador.' },
    { key: 'custoPorAluno', label: 'Custo por aluno', unit: 'R$', help: 'Exemplo: valor cobrado pela instituição.' },
  ] },
  { title: 'Gastos do mês', fields: [
    { key: 'anuncios', label: 'Anúncios', unit: 'R$' },
    { key: 'vercelUsd', label: 'Hospedagem (Vercel Pro)', unit: 'US$', help: 'O plano grátis não permite uso comercial.' },
    { key: 'supabaseUsd', label: 'Banco de dados (Supabase Pro)', unit: 'US$', help: 'Opcional. O grátis pausa com pouco uso em 7 dias.' },
    { key: 'dolar', label: 'Dólar usado na conta', unit: 'R$', help: 'Exemplo. Confira a cotação do dia.' },
    { key: 'outrosFixos', label: 'Outros gastos fixos', unit: 'R$' },
  ] },
]

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function initialText(): Record<keyof SimulatorInput, string> {
  const base = Object.fromEntries(Object.entries(EXEMPLO).map(([key, value]) => [key, String(value).replace('.', ',')])) as Record<keyof SimulatorInput, string>
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>
    for (const key of Object.keys(base) as Array<keyof SimulatorInput>) if (typeof saved[key] === 'string') base[key] = saved[key]
  } catch { /* sem valores salvos, fica o exemplo */ }
  return base
}

/** Aceita 1.500,50, 1500,50 e 5.5. */
function toNumber(text: string) {
  const clean = text.trim()
  const thousands = clean.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(clean)
  return Number(thousands ? clean.replace(/\./g, '').replace(',', '.') : clean) || 0
}

export function AdminSimulator() {
  const [text, setText] = useState(initialText)
  const input = Object.fromEntries(Object.entries(text).map(([key, value]) => [key, toNumber(value)])) as SimulatorInput
  const result = simulate(input)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(text)) } catch { /* navegador sem armazenamento */ }
  }, [text])

  const lines: Array<[string, number]> = [
    ['Taxas de pagamento', result.taxas],
    ['Impostos', result.impostos],
    ['Custo dos alunos', result.alunos],
    ['Anúncios', result.anuncios],
    ['Hospedagem e banco', result.ferramentas],
    ['Outros gastos', result.outros],
  ]
  const profit = result.lucro >= 0

  return (
    <AdminShell title="Simulador de custos">
      <p className="max-w-2xl text-navy/75">Mude os números e veja quanto sobra no mês. É uma simulação: não altera preço nem pagamento do site.</p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="order-2 space-y-8 lg:order-1">
          {sections.map((section) => (
            <fieldset key={section.title}>
              <legend className="font-display text-lg font-extrabold text-navy">{section.title}</legend>
              <div className="mt-3 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                {section.fields.map((field) => (
                  <label key={field.key} className="block text-sm font-semibold text-navy">
                    {field.label} ({field.unit})
                    <input className="field" inputMode="decimal" value={text[field.key]} onChange={(e) => setText((prev) => ({ ...prev, [field.key]: e.target.value.replace(/[^\d.,]/g, '') }))} />
                    {field.help && <span className="mt-1 block font-normal text-navy/65">{field.help}</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="space-y-2 text-sm text-navy/70">
            <p>Preço, vendas, anúncios e dólar são exemplos. As taxas (0,99% no Pix e 4,98% no cartão à vista, recebendo na hora) são do Link de Pagamento do Mercado Pago, segundo o site Calculadora de Taxas em dezembro de 2026. Confirme na sua conta.</p>
            <button type="button" className="btn-touch font-bold text-electric" onClick={() => setText(Object.fromEntries(Object.entries(EXEMPLO).map(([key, value]) => [key, String(value).replace('.', ',')])) as Record<keyof SimulatorInput, string>)}>Voltar aos valores de exemplo</button>
          </div>
        </div>
        <section className="order-1 rounded-3xl bg-white p-5 shadow-card lg:sticky lg:top-6 lg:order-2" aria-label="Resultado">
          <p className="text-sm text-navy/65">{profit ? 'Sobra no mês' : 'Falta no mês'}</p>
          <p className={`font-display text-4xl font-extrabold ${profit ? 'text-navy' : 'text-red-600'}`} aria-live="polite">{money(Math.abs(result.lucro))}</p>
          <dl className="mt-4 space-y-2 text-sm text-navy/75">
            <div className="flex justify-between gap-3 border-b border-navy/10 pb-2 font-bold text-navy"><dt>Entrou</dt><dd>{money(result.receita)}</dd></div>
            {lines.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd>- {money(value)}</dd></div>)}
          </dl>
          <div className="mt-4 space-y-2 rounded-2xl bg-mist p-4 text-sm text-navy">
            <p>{result.vendasParaEmpatar === null
              ? 'Cada venda dá prejuízo. Aumente o preço ou reduza o custo por aluno.'
              : result.vendasParaEmpatar === 0 ? 'Sem gastos fixos, a primeira venda já dá resultado.'
                : <>Você empata com <strong>{result.vendasParaEmpatar} {result.vendasParaEmpatar === 1 ? 'venda' : 'vendas'}</strong> no mês.</>}</p>
            {result.anuncioPorVenda !== null && result.anuncioPorVenda > 0 && <p>Cada aluno custou <strong>{money(result.anuncioPorVenda)}</strong> em anúncio.</p>}
          </div>
        </section>
      </div>
    </AdminShell>
  )
}
