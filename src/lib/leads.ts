import { supabase } from './supabase'
import { captureUtms } from './utm'
import { onlyDigits } from './validators'

export type LeadInput = {
  fullName: string
  phone: string
  stageInterest: string
  source: string
  consentText: string
}

export async function saveLead(input: LeadInput): Promise<void> {
  if (!supabase) {
    throw new Error('O cadastro de contato ainda não está configurado.')
  }
  const utm = captureUtms()
  const { error } = await supabase.from('leads').insert({
    full_name: input.fullName.trim(),
    phone: onlyDigits(input.phone),
    stage_interest: input.stageInterest,
    source: input.source,
    page_path: window.location.pathname,
    consent: true,
    consent_text: input.consentText,
    ...utm,
  })
  if (error) throw error
}
