const KEY = 'tse-cookie-consent'

export type CookiePreference = {
  essential: true
  analytics: boolean
  marketing: boolean
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    fbq?: ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown }
    _fbq?: unknown
  }
}

let gaId = ''
let pixelId = ''

export function setTrackingIds(ga: string, pixel: string) {
  const nextGa = ga.trim()
  const nextPixel = pixel.trim()
  gaId = /^G-[A-Z0-9]+$/.test(nextGa) ? nextGa : ''
  pixelId = /^\d{5,20}$/.test(nextPixel) ? nextPixel : ''
}

export function getConsent(): CookiePreference | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    if (raw === 'accepted') return { essential: true, analytics: true, marketing: true }
    if (raw === 'rejected') return { essential: true, analytics: false, marketing: false }
    const parsed = JSON.parse(raw) as Partial<CookiePreference>
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
    }
  } catch {
    return null
  }
}

export function setConsent(pref: Omit<CookiePreference, 'essential'>) {
  const next: CookiePreference = { essential: true, analytics: pref.analytics, marketing: pref.marketing }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* navegação privada */
  }
  loadTrackers()
}

let gaLoaded = false
let pixelLoaded = false

export function loadTrackers() {
  const consent = getConsent()
  if (!consent) return

  if (consent.analytics && gaId && !gaLoaded) {
    gaLoaded = true
    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
    document.head.appendChild(s)
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', gaId, { anonymize_ip: true })
  }

  if (consent.marketing && pixelId && !pixelLoaded) {
    pixelLoaded = true
    const f = window
    if (!f.fbq) {
      const n = function (...args: unknown[]) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const self = n as any
        if (self.callMethod) self.callMethod(...args)
        else self.queue.push(args)
      } as unknown as NonNullable<Window['fbq']>
      if (!f._fbq) f._fbq = n
      n.push = n
      n.loaded = true
      n.version = '2.0'
      n.queue = []
      f.fbq = n
      const t = document.createElement('script')
      t.async = true
      t.src = 'https://connect.facebook.net/en_US/fbevents.js'
      document.head.appendChild(t)
    }
    f.fbq!('init', pixelId)
    f.fbq!('track', 'PageView')
  }
}

export function trackLead(source: string) {
  const consent = getConsent()
  if (!consent) return
  if (consent.analytics) window.gtag?.('event', 'generate_lead', { method: 'whatsapp', source })
  if (consent.marketing) window.fbq?.('track', 'Contact', { source })
}

/** Mostra em qual pergunta as pessoas param. Só mede com o consentimento de cookies. */
export function trackJourneyStep(step: string) {
  if (getConsent()?.analytics) window.gtag?.('event', 'percurso_etapa', { etapa: step })
}
