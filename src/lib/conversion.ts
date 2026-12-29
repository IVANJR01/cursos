function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

function formatOfferPrice(priceCents: number): string | null {
  if (!Number.isFinite(priceCents) || priceCents <= 0) return null
  return (priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export const EXPRESS_STAGES = ['Ensino Fundamental', 'Ensino Médio'] as const
export type ExpressStage = (typeof EXPRESS_STAGES)[number]

export function stageFromSlug(slug: string): ExpressStage | '' {
  if (slug.includes('fundamental')) return 'Ensino Fundamental'
  if (slug.includes('medio')) return 'Ensino Médio'
  return ''
}

export function courseSlugFromStage(stage: string) {
  if (stage === 'Ensino Fundamental' || stage === 'fundamental') return 'ensino-fundamental'
  if (stage === 'Ensino Médio' || stage === 'medio') return 'ensino-medio'
  return ''
}

export function expressLeadWhatsAppMessage(nome: string, etapa: string) {
  return `Olá! Me chamo ${nome.trim()}, tenho interesse no ${etapa} e gostaria de concluir minha matrícula.`
}

export function checkoutHelpWhatsAppMessage(courseTitle: string, priceCents: number) {
  const price = formatOfferPrice(priceCents)
  return price
    ? `Olá! Preciso de ajuda com a matrícula de ${courseTitle}. Valor informado: ${price}.`
    : `Olá! Preciso de ajuda com a matrícula de ${courseTitle}.`
}

export function checkoutWhatsAppPayMessage(courseTitle: string, priceCents: number) {
  const price = formatOfferPrice(priceCents)
  return price
    ? `Olá! Quero pagar a matrícula de ${courseTitle} no valor de ${price}.`
    : `Olá! Quero seguir com a matrícula de ${courseTitle}.`
}

export function enrollmentFollowUpWhatsAppMessage(courseTitle: string, enrollmentId: string) {
  const shortId = shortEnrollmentId(enrollmentId)
  return `Olá! Enviei o comprovante da matrícula de ${courseTitle}. Identificador: ${shortId}. Aguardo a conferência.`
}

export function shortEnrollmentId(enrollmentId: string) {
  return enrollmentId.replace(/-/g, '').slice(0, 8).toUpperCase()
}

export function leadWelcomeMessage(name: string, stage: string) {
  const etapa = stage.trim() || 'a conclusão dos estudos'
  return `Olá, ${name.trim() || 'tudo bem'}! Recebemos seu contato sobre ${etapa}. Vamos te orientar nos próximos passos da matrícula.`
}

export function paymentReminderMessage(name: string, courseTitle: string) {
  const curso = courseTitle.trim() || 'sua matrícula'
  return `Olá, ${name.trim() || 'tudo bem'}! Lembrete: o pagamento de ${curso} ainda está pendente. Quando puder, envie o comprovante para a conferência da equipe.`
}

export function proofReceivedMessage(name: string, enrollmentId: string) {
  const shortId = enrollmentId ? shortEnrollmentId(enrollmentId) : ''
  const suffix = shortId ? ` Matrícula ${shortId}.` : ''
  return `Olá, ${name.trim() || 'tudo bem'}! Recebemos o comprovante.${suffix} Próximo passo: envio dos documentos na Área do Aluno.`
}

export function proofRejectedMessage(name: string, enrollmentId: string, reason: string) {
  const shortId = enrollmentId ? shortEnrollmentId(enrollmentId) : ''
  const suffix = shortId ? ` da matrícula ${shortId}` : ''
  const motivo = reason.trim() ? ` Motivo: ${reason.trim()}.` : ''
  return `Olá, ${name.trim() || 'tudo bem'}! O comprovante${suffix} não pôde ser aceito.${motivo} Envie um novo arquivo legível, com valor e data visíveis.`
}

export function adminWhatsAppMessages(input: {
  name: string
  stage?: string
  courseTitle?: string
  enrollmentId?: string
  rejectionReason?: string
  /** Primeira mensagem já montada com as respostas da pessoa. */
  welcome?: string
}) {
  return [
    { id: 'welcome', label: 'Primeira mensagem', text: input.welcome || leadWelcomeMessage(input.name, input.stage ?? '') },
    { id: 'reminder', label: 'Lembrete de pagamento', text: paymentReminderMessage(input.name, input.courseTitle ?? '') },
    { id: 'proof', label: 'Pagamento recebido, pedir documentos', text: proofReceivedMessage(input.name, input.enrollmentId ?? '') },
    { id: 'rejected', label: 'Comprovante recusado', text: proofRejectedMessage(input.name, input.enrollmentId ?? '', input.rejectionReason ?? '') },
  ]
}

export function phoneLooksValid(phone: string) {
  const digits = onlyDigits(phone)
  return digits.length >= 10 && digits.length <= 13
}
