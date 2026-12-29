import { supabase } from './supabase'
import { captureUtms } from './utm'
import { onlyDigits } from './validators'

export type LeadInput = {
  fullName: string
  phone: string
  stageInterest: string
  courseSlug?: string
  source: string
  consentText: string
}

export async function saveLead(input: LeadInput): Promise<void> {
  if (!supabase) {
    throw new Error('O cadastro de contato ainda não está configurado.')
  }
  const attribution = captureUtms()
  const clip = (value: string, max: number) => value.trim().slice(0, max)
  const { data, error } = await supabase.rpc('register_lead', {
    p_full_name: input.fullName.trim(),
    p_phone: onlyDigits(input.phone),
    p_stage_interest: input.stageInterest,
    p_course_slug: clip(input.courseSlug ?? '', 80),
    p_source: input.source,
    p_page_path: window.location.pathname,
    p_consent_text: input.consentText,
    p_utm_source: clip(attribution.utm_source, 120),
    p_utm_medium: clip(attribution.utm_medium, 120),
    p_utm_campaign: clip(attribution.utm_campaign, 120),
    p_utm_content: clip(attribution.utm_content, 120),
    p_utm_term: clip(attribution.utm_term, 120),
    p_fbclid: clip(attribution.fbclid, 200),
    p_gclid: clip(attribution.gclid, 200),
  })
  if (error) throw error
  if (typeof data === 'string' && data) {
    try {
      sessionStorage.setItem('tse-lead-id', data)
    } catch {
      /* ignore */
    }
  }
}

/** Contato já gravado: guarda nele as respostas. Se falhar, a pessoa segue normalmente. */
export async function saveLeadAnswers(source: string, stageInterest: string): Promise<void> {
  const id = storedLeadId()
  if (!supabase || !id) return
  try {
    await supabase.rpc('save_lead_answers', { p_lead_id: id, p_source: source, p_stage_interest: stageInterest })
  } catch {
    /* o contato continua salvo */
  }
}

export function storedLeadId(): string | null {
  try {
    return sessionStorage.getItem('tse-lead-id')
  } catch {
    return null
  }
}
