/** Regras e rótulos do painel da equipe, sem acesso ao banco. */

export const LEAD_STAGES = [
  { id: 'novo', label: 'Novo' },
  { id: 'em_contato', label: 'Em conversa' },
  { id: 'qualificado', label: 'Interessado' },
  { id: 'matriculado', label: 'Matriculado' },
  { id: 'perdido', label: 'Desistiu' },
]

const ENROLLMENT_LABELS: Record<string, string> = {
  rascunho: 'Começou, não terminou',
  aguardando_pagamento: 'Aguardando pagamento',
  pagamento_em_analise: 'Pagamento em conferência',
  ativa: 'Ativa',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
  reprovada: 'Reprovada',
}
export const ENROLLMENT_STATUSES = Object.keys(ENROLLMENT_LABELS)
export const enrollmentStatusLabel = (status: string) => ENROLLMENT_LABELS[status] ?? 'Sem situação'

export const REQUIRED_DOCUMENTS = ['rg_front', 'rg_back', 'cpf', 'address_proof', 'school_transcript']
const DOCUMENT_LABELS: Record<string, string> = {
  rg_front: 'RG, frente',
  rg_back: 'RG, verso',
  cpf: 'CPF',
  address_proof: 'Comprovante de endereço',
  school_transcript: 'Histórico escolar',
  other: 'Outro documento',
}
export const documentKindLabel = (kind: string) => DOCUMENT_LABELS[kind] ?? 'Outro documento'

const DOCUMENT_STATUS: Record<string, string> = { pending: 'Para analisar', approved: 'Aprovado', rejected: 'Recusado' }
export const documentStatusLabel = (status: string) => DOCUMENT_STATUS[status] ?? 'Para analisar'

/** O banco guarda texto livre; um valor antigo continua na lista para não se perder. */
export function certificateOptions(current: string) {
  const base = ['', 'Em análise na instituição', 'Emitido pela instituição']
  const value = current === 'not_started' ? '' : current
  return base.includes(value) ? base : [...base, value]
}

/** Só estes esperam uma decisão da equipe. O Mercado Pago automático confirma sozinho. */
export function paymentNeedsReview(payment: { status: string; provider: string; proof_storage_path: string }) {
  if (payment.status !== 'pendente') return false
  return payment.provider === 'external_link' || (payment.provider === 'pix_manual' && Boolean(payment.proof_storage_path))
}

/** "1.500,50", "1500,5" ou "1500" em centavos. Texto inválido devolve null. */
export function reaisToCents(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '')
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(clean)) return null
  const [whole, cents = ''] = clean.replace(/\./g, '').split(',')
  const total = Number(whole) * 100 + Number(cents.padEnd(2, '0'))
  return Number.isSafeInteger(total) && total <= 2_000_000_000 ? total : null
}

export function centsToReais(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export type SetupInput = {
  whatsapp: string
  institutionComplete: boolean
  pricedOffers: number
  activeMethods: number
  hasExamUrl: boolean
}

export function setupTasks(input: SetupInput) {
  return [
    { id: 'whatsapp', done: Boolean(input.whatsapp.trim()), title: 'Colocar o WhatsApp de atendimento', why: 'Sem ele, os botões do site abrem só o formulário.', to: '/admin/configuracoes' },
    { id: 'institution', done: input.institutionComplete, title: 'Preencher a instituição que certifica', why: 'Razão social, CNPJ, modalidade e ato de autorização.', to: '/admin/configuracoes#instituicao' },
    { id: 'price', done: input.pricedOffers > 0, title: 'Definir o preço do curso', why: 'Sem preço, a matrícula não abre no site.', to: '/admin/cursos' },
    { id: 'payment', done: input.activeMethods > 0, title: 'Escolher como vai receber', why: 'Pix ou link de pagamento.', to: '/admin/pagamentos' },
    { id: 'exam', done: input.hasExamUrl, title: 'Cadastrar o link da prova', why: 'O aluno só acessa a prova quando o link existe.', to: '/admin/cursos' },
  ]
}
