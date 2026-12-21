import { SITE } from '../config/site'
import { trackLead } from './tracking'

let whatsappNumber = ''

export function setWhatsAppNumber(value: string) {
  whatsappNumber = value.replace(/\D/g, '')
}

export function getWhatsAppNumber() {
  return whatsappNumber
}

export function getWhatsAppLink(message: string = SITE.whatsappMessage): string {
  if (!whatsappNumber) return '/#contato'
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}

export function openWhatsApp(message?: string, source = 'cta') {
  trackLead(source)
  const url = getWhatsAppLink(message)
  if (url.startsWith('/')) {
    window.location.href = url
    return
  }
  const win = window.open(url, '_blank', 'noopener,noreferrer')
  if (!win) window.location.href = url
}

export const MESSAGES = {
  fundamental:
    'Olá! Tenho interesse em concluir o Ensino Fundamental. Gostaria de receber informações sobre as modalidades e os requisitos.',
  medioPagar:
    'Olá! Quero informações sobre a conclusão do Ensino Médio. Como faço a inscrição?',
  medioApoio:
    'Olá! Quero terminar o Ensino Médio, mas não me sinto pronto para a prova. Podem me ajudar?',
  medioProva:
    'Olá! Quero informações sobre a conclusão do Ensino Médio. Como faço para começar?',
  medio:
    'Olá! Tenho interesse em concluir o Ensino Médio. Gostaria de receber informações sobre as modalidades e os requisitos.',
}
