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
  const { error } = await supabase.from('leads').insert({
    full_name: input.fullName.trim(),
    phone: onlyDigits(input.phone),
    stage_interest: input.stageInterest,
    course_slug: clip(input.courseSlug ?? '', 80),
    source: input.source,
    page_path: window.location.pathname,
    consent: true,
    consent_text: input.consentText,
    utm_source: clip(attribution.utm_source, 120),
    utm_medium: clip(attribution.utm_medium, 120),
    utm_campaign: clip(attribution.utm_campaign, 120),
    utm_content: clip(attribution.utm_content, 120),
    utm_term: clip(attribution.utm_term, 120),
    fbclid: clip(attribution.fbclid, 200),
    gclid: clip(attribution.gclid, 200),
  })
  if (error) throw error
}
