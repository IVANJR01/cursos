import { SITE } from '../config/site'
import { trackLead } from './tracking'

let whatsappNumber = ''
let defaultMessage = SITE.whatsappMessage

export function setWhatsAppNumber(value: string) {
  whatsappNumber = value.replace(/\D/g, '')
}

export function setWhatsAppDefaultMessage(value: string) {
  defaultMessage = value.trim() || SITE.whatsappMessage
}

export function getWhatsAppNumber() {
  return whatsappNumber
}

export function getWhatsAppLink(message: string = defaultMessage): string | null {
  if (!whatsappNumber) return null
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}

export function openWhatsApp(message?: string, source = 'cta') {
  trackLead(source)
  const url = getWhatsAppLink(message || defaultMessage)
  if (!url) return false
  const win = window.open(url, '_blank', 'noopener,noreferrer')
  if (!win) window.location.href = url
  return true
}

export const MESSAGES = {
  fundamental:
    'Olá! Tenho interesse em concluir o Ensino Fundamental. Gostaria de receber informações sobre as modalidades e os requisitos.',
  medio:
    'Olá! Tenho interesse em concluir o Ensino Médio. Gostaria de receber informações sobre as modalidades e os requisitos.',
}
