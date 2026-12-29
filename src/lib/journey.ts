import type { ExpressStage } from './conversion'

export type Situacao = 'fundamental' | 'medio' | 'medio-incompleto' | 'nao-sei'
export type Idade = 'menor' | 'maior'
export type Objetivo = 'emprego' | 'faculdade' | 'concurso' | 'sonho'
export type Receio = 'golpe' | 'prova' | 'tempo' | 'dinheiro'
/** Caminhos com valor. Os dois têm prova. */
export type Caminho = 'pronto' | 'estudar'
export type Preparo = Caminho | 'nao-sei'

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

/** Os dois caminhos têm prova: o certificado depende da aprovação. */
export const PREPAROS: { id: Preparo; label: string; hint: string; frase: string }[] = [
  { id: 'pronto', label: 'Sim, quero fazer a prova', hint: 'Já me sinto pronto', frase: 'já quero fazer a prova' },
  { id: 'estudar', label: 'Quero ajuda para passar', hint: 'Me preparo primeiro e depois faço a prova', frase: 'quero ajuda para me preparar e passar' },
  { id: 'nao-sei', label: 'Ainda não sei', hint: 'Quero comparar os dois caminhos', frase: 'ainda não sei se faço agora ou estudo antes' },
]

/** Valor de cada caminho do Ensino Médio, em centavos. Com zero, a tela de valores não aparece. */
export const VALORES: Record<Caminho, number> = { pronto: 50000, estudar: 55000 }
/** Parcelas sem juros para o aluno; a taxa fica com a escola. */
export const PARCELAS_SEM_JUROS = 2

export const QUESTIONS = 5
export const VALUE_STEP = 6
export const CONTACT_STEP = 7
export const RESULT_STEP = 8

/** Só mostra valor a quem pode se matricular no Médio, e só com os dois valores definidos. */
export function showsValues(a: Answers, valores = VALORES): boolean {
  return canGoToCheckout(a) && valores.pronto > 0 && valores.estudar > 0
}

/** Próxima tela, pulando os valores quando não há o que mostrar e o contato já gravado. */
export function stepAfter(step: number, a: Answers, values: boolean): number {
  let next = step + 1
  if (next === VALUE_STEP && !values) next = CONTACT_STEP
  if (next === CONTACT_STEP && a.salvo) next = RESULT_STEP
  return next
}

export function stepBefore(step: number, values: boolean): number {
  return step === CONTACT_STEP && !values ? QUESTIONS : step - 1
}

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

/** Só quem já terminou o Fundamental e é maior de idade segue para a matrícula do Médio. */
export function canGoToCheckout(a: Answers): boolean {
  return a.idade === 'maior' && stageFor(a.situacao) === 'Ensino Médio'
}

/** Aparece no Painel, na origem do contato (limite de 40 letras no banco). */
export function journeySource(a: Answers): string {
  return ['percurso', a.objetivo, a.receio, a.preparo].filter(Boolean).join(':').slice(0, 40)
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
