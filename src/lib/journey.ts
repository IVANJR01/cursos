import type { ExpressStage } from './conversion'

export type Situacao = 'fundamental' | 'medio' | 'medio-incompleto' | 'nao-sei'
export type Idade = 'menor' | 'maior'
export type Objetivo = 'emprego' | 'faculdade' | 'concurso' | 'sonho'
export type Receio = 'golpe' | 'prova' | 'tempo' | 'dinheiro'
export type Preparo = 'prova' | 'preparar' | 'nao-sei'

export type Answers = {
  situacao?: Situacao
  idade?: Idade
  objetivo?: Objetivo
  receio?: Receio
  preparo?: Preparo
  nome?: string
  telefone?: string
  /** O contato já foi gravado; voltar e avançar não pode gravar de novo. */
  salvo?: boolean
}

export const SITUACOES: { id: Situacao; label: string; hint?: string }[] = [
  { id: 'fundamental', label: 'Parei antes de terminar o Fundamental', hint: 'Não terminei o 9º ano (antiga 8ª série)' },
  { id: 'medio', label: 'Terminei o Fundamental', hint: 'Mas não comecei o Ensino Médio' },
  { id: 'medio-incompleto', label: 'Comecei o Médio e parei', hint: 'Fiz o 1º ou o 2º ano, ou parei no 3º' },
  { id: 'nao-sei', label: 'Não lembro direito', hint: 'Sem problema, a gente ajuda você' },
]

export const IDADES: { id: Idade; label: string }[] = [
  { id: 'maior', label: 'Sim, tenho 18 anos ou mais' },
  { id: 'menor', label: 'Ainda não' },
]

export const OBJETIVOS: { id: Objetivo; label: string; frase: string }[] = [
  { id: 'emprego', label: 'Um emprego melhor', frase: 'um emprego melhor' },
  { id: 'faculdade', label: 'Fazer faculdade ou curso técnico', frase: 'fazer faculdade ou curso técnico' },
  { id: 'concurso', label: 'Prestar concurso', frase: 'prestar concurso' },
  { id: 'sonho', label: 'Realizar um sonho meu', frase: 'realizar um sonho' },
]

export const RECEIOS: { id: Receio; label: string; frase: string }[] = [
  { id: 'golpe', label: 'Medo de cair em golpe', frase: 'saber se é seguro' },
  { id: 'prova', label: 'Medo da prova', frase: 'como é a prova' },
  { id: 'tempo', label: 'Falta de tempo', frase: 'quanto tempo preciso ter' },
  { id: 'dinheiro', label: 'O preço', frase: 'o valor e como pagar' },
]

/** A prova é o Encceja, pública e gratuita. O que o site vende é só a preparação. */
export const PREPAROS: { id: Preparo; label: string; frase: string }[] = [
  { id: 'prova', label: 'Fazer a prova', frase: 'já quero fazer a prova' },
  { id: 'preparar', label: 'Não me sinto preparado', frase: 'não me sinto preparado' },
  { id: 'nao-sei', label: 'Ainda não sei do que preciso', frase: 'ainda não sei do que preciso' },
]

export const QUESTIONS = 5
export const CONTACT_STEP = QUESTIONS + 1
export const RESULT_STEP = CONTACT_STEP + 1

/** Até onde a pessoa pode ir com o que já respondeu. */
export function furthestStep(a: Answers): number {
  if (!a.situacao) return 1
  if (a.idade !== 'maior') return 2
  if (!a.objetivo) return 3
  if (!a.receio) return 4
  if (!a.preparo) return QUESTIONS
  return a.salvo ? RESULT_STEP : CONTACT_STEP
}

/** Etapa indicada. Vazio quando a pessoa não lembra: quem define é o atendimento. */
export function stageFor(situacao: Situacao | undefined): ExpressStage | '' {
  if (situacao === 'fundamental') return 'Ensino Fundamental'
  if (situacao === 'medio' || situacao === 'medio-incompleto') return 'Ensino Médio'
  return ''
}

/** A Preparação EJA também cobre as provas do Fundamental (confirmado pelo dono do curso em 29/12/2026). */
export const PREP_COVERS_FUNDAMENTAL: boolean = true

/** Maior de idade segue para a matrícula. Sem o Fundamental completo, só se o curso cobrir essa etapa. */
export function canGoToCheckout(a: Answers, coversFundamental = PREP_COVERS_FUNDAMENTAL): boolean {
  if (a.idade !== 'maior' || !a.situacao) return false
  return coversFundamental || stageFor(a.situacao) === 'Ensino Médio'
}

const SITUACAO_CODE: Record<Situacao, string> = { fundamental: 'f', medio: 'm', 'medio-incompleto': 'i', 'nao-sei': 'n' }

/** As respostas, na origem do contato (limite de 40 letras no banco). O painel lê com leadAnswers.ts. */
export function journeySource(a: Answers): string {
  return ['percurso', a.objetivo, a.receio, a.preparo, a.situacao && SITUACAO_CODE[a.situacao]].filter(Boolean).join(':').slice(0, 40)
}

export function journeyWhatsAppMessage(a: Answers): string {
  const situacao = SITUACOES.find((x) => x.id === a.situacao)
  const objetivo = OBJETIVOS.find((x) => x.id === a.objetivo)
  const receio = RECEIOS.find((x) => x.id === a.receio)
  const preparo = PREPAROS.find((x) => x.id === a.preparo)
  return [
    `Olá! Me chamo ${(a.nome ?? '').trim()} e quero concluir meus estudos.`,
    situacao && `Minha situação: ${situacao.label}.`,
    objetivo && `Meu objetivo: ${objetivo.frase}.`,
    receio && `Quero entender: ${receio.frase}.`,
    preparo && `Sobre a prova: ${preparo.frase}.`,
  ].filter(Boolean).join(' ')
}

const KEY = 'tse-percurso'

export function loadAnswers(): Answers {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Answers
  } catch {
    return {}
  }
}

export function storeAnswers(a: Answers) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    /* navegação privada */
  }
}
