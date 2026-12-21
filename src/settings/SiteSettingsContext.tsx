import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { SITE } from '../config/site'
import { supabase } from '../lib/supabase'
import { loadTrackers, setTrackingIds } from '../lib/tracking'
import { setWhatsAppDefaultMessage, setWhatsAppNumber } from '../lib/whatsapp'

export type SiteSettings = {
  brand_name: string
  whatsapp_number: string
  contact_email: string
  city_uf: string
  instagram_url: string
  certifying_institution_name: string
  cnpj: string
  authorization_act: string
  authorization_modality: string
  authorization_consult_url: string
  certificate_consult_url: string
  ga_measurement_id: string
  meta_pixel_id: string
  whatsapp_default_message: string
  cookie_banner_text: string
  cookie_banner_enabled: boolean
  site_url: string
  transparency_intro: string
  presell_copy: Record<string, string>
}

const emptySettings: SiteSettings = {
  brand_name: SITE.brandName,
  whatsapp_number: '',
  contact_email: '',
  city_uf: '',
  instagram_url: '',
  certifying_institution_name: '',
  cnpj: '',
  authorization_act: '',
  authorization_modality: '',
  authorization_consult_url: '',
  certificate_consult_url: '',
  ga_measurement_id: '',
  meta_pixel_id: '',
  whatsapp_default_message: '',
  cookie_banner_text: '',
  cookie_banner_enabled: true,
  site_url: '',
  transparency_intro: '',
  presell_copy: {},
}

type Ctx = {
  settings: SiteSettings
  loading: boolean
  institutionReady: boolean
}

const SiteSettingsContext = createContext<Ctx>({
  settings: emptySettings,
  loading: true,
  institutionReady: false,
})

export function institutionIsReady(s: SiteSettings): boolean {
  return Boolean(
    s.certifying_institution_name.trim() &&
      s.cnpj.trim() &&
      s.authorization_act.trim() &&
      s.authorization_modality.trim(),
  )
}

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(emptySettings)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase) {
        setWhatsAppNumber('')
        setLoading(false)
        return
      }
      const baseColumns = 'brand_name, whatsapp_number, contact_email, city_uf, instagram_url, certifying_institution_name, cnpj, authorization_act, authorization_modality, authorization_consult_url, certificate_consult_url, ga_measurement_id, meta_pixel_id, whatsapp_default_message, cookie_banner_text, cookie_banner_enabled, site_url, presell_copy'
      const withIntro = await supabase
        .from('site_settings')
        .select(`${baseColumns}, transparency_intro`)
        .eq('id', 1)
        .maybeSingle()
      const fallback = withIntro.error
        ? await supabase.from('site_settings').select(baseColumns).eq('id', 1).maybeSingle()
        : null
      const data = withIntro.error ? fallback?.data : withIntro.data
      if (!alive) return
      if (data) {
        const row = data as Partial<SiteSettings>
        const next = { ...emptySettings, ...row, transparency_intro: row.transparency_intro ?? '' }
        setSettings(next)
        setWhatsAppNumber(next.whatsapp_number)
        setWhatsAppDefaultMessage(next.whatsapp_default_message)
        setTrackingIds(next.ga_measurement_id, next.meta_pixel_id)
        loadTrackers()
      } else {
        setWhatsAppNumber('')
      }
      setLoading(false)
    }
    void load()
    return () => {
      alive = false
    }
  }, [])

  const value = useMemo(
    () => ({ settings, loading, institutionReady: institutionIsReady(settings) }),
    [settings, loading],
  )

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext)
}
