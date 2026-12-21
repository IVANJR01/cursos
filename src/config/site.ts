/**
 * Fallbacks visuais. Preço, Pix, Mercado Pago, prova, WhatsApp e instituição
 * vêm do banco (site_settings, offers, payment_settings), nunca deste arquivo.
 */

export const SITE = {
  brandName: 'Termine Seus Estudos',
  whatsappMessage:
    'Olá! Tenho interesse em concluir meus estudos. Gostaria de receber informações sobre o Ensino Fundamental e o Ensino Médio.',
}

export const OFERTA_MEDIO = {
  questoes: 85,
  prazoDiasUteis: 7,
  idadeMinima: 18,
}

export const HERO_IMAGE = '/hero.webp'

export type Testimonial = { nome: string; etapa: string; texto: string; foto?: string }
