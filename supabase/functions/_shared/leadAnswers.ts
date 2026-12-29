/** Lê as respostas do percurso (/comecar) guardadas na origem do contato. Usado no painel e no e-mail de aviso, sem dependências. */

export type LeadAnswer = { id: string; question: string; answer: string }

// Os textos repetem as opções de src/lib/journey.ts; um teste confere se continuam iguais.
const SITUACAO: Record<string, string> = {
  f: 'Parei antes de terminar o Fundamental',
  m: 'Terminei o Fundamental',
  i: 'Comecei o Médio e parei',
  n: 'Não lembro direito',
}
const OBJETIVO: Record<string, string> = {
  emprego: 'Um emprego melhor',
  faculdade: 'Fazer faculdade ou curso técnico',
  concurso: 'Prestar concurso',
  sonho: 'Realizar um sonho meu',
}
const RECEIO: Record<string, string> = {
  golpe: 'Medo de cair em golpe',
  prova: 'Medo da prova',
  tempo: 'Falta de tempo',
  dinheiro: 'O preço',
}
const PREPARO: Record<string, string> = {
  prova: 'Fazer a prova',
  preparar: 'Não me sinto preparado',
  'nao-sei': 'Ainda não sei do que preciso',
}

/** Contatos antigos não têm a primeira resposta exata: a etapa do contato dá a ideia. */
const POR_ETAPA: Record<string, string> = {
  'Ensino Fundamental': SITUACAO.f,
  'Ensino Médio': 'Já terminou o Fundamental, falta o Médio',
  'Não lembra a etapa': SITUACAO.n,
}

function codes(source: string) {
  const [kind, objetivo = '', receio = '', preparo = '', situacao = ''] = source.split(':')
  return kind === 'percurso' ? { objetivo, receio, preparo, situacao } : null
}

/** Vazio quando a pessoa só deixou o contato, sem responder às perguntas. */
export function leadAnswers(source: string, stage: string): LeadAnswer[] {
  const c = codes(source)
  if (!c) return []
  return [
    { id: 'situacao', question: 'Até onde estudou', answer: SITUACAO[c.situacao] ?? POR_ETAPA[stage] ?? '' },
    { id: 'objetivo', question: 'O que quer conquistar', answer: OBJETIVO[c.objetivo] ?? '' },
    { id: 'receio', question: 'O que preocupa', answer: RECEIO[c.receio] ?? '' },
    { id: 'preparo', question: 'O que quer fazer agora', answer: PREPARO[c.preparo] ?? '' },
  ].filter((item) => item.answer)
}

const PARA: Record<string, string> = {
  emprego: ' para conseguir um emprego melhor',
  faculdade: ' para fazer faculdade ou curso técnico',
  concurso: ' para prestar concurso',
  sonho: ' para realizar um sonho seu',
}
const CONVITE: Record<string, string> = {
  golpe: 'Você contou que tem medo de cair em golpe, e é certo conferir antes. Posso te mostrar quem somos e como funciona?',
  prova: 'Você contou que tem medo da prova. Posso te explicar como ela é e como a preparação ajuda?',
  tempo: 'Você contou que tem pouco tempo. Quantas horas por semana você consegue estudar?',
  dinheiro: 'Você contou que se preocupa com o preço. Posso te passar o valor e as formas de pagamento?',
}

/** Primeira mensagem para a equipe mandar, puxando o que a pessoa respondeu. */
export function leadOpener(name: string, source: string, stage: string): string {
  const hello = `Olá, ${name.trim().split(/\s+/)[0] || 'tudo bem'}! Aqui é da 3M CURSOS.`
  const goal = stage === 'Ensino Fundamental' || stage === 'Ensino Médio' ? `concluir o ${stage}` : 'concluir seus estudos'
  const c = codes(source)
  if (!c) return `${hello} Recebemos seu contato no site. Você quer ${goal}? Me conta até que série você estudou.`
  return `${hello} Vi que você quer ${goal}${PARA[c.objetivo] ?? ''}. ${CONVITE[c.receio] ?? 'Como posso te ajudar?'}`
}
