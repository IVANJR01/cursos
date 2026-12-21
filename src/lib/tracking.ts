const KEY = 'tse-cookie-consent'
export type Consent = 'accepted' | 'rejected' | null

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
  gaId = ga
  pixelId = pixel
}

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'accepted' || v === 'rejected' ? v : null
  } catch {
    return null
  }
}

export function setConsent(v: Exclude<Consent, null>) {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    /* navegação privada: ignora */
  }
  if (v === 'accepted') loadTrackers()
}

let loaded = false
export function loadTrackers() {
  if (loaded || getConsent() !== 'accepted') return
  loaded = true

  if (gaId) {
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

  if (pixelId) {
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
  if (getConsent() !== 'accepted') return
  window.gtag?.('event', 'generate_lead', { method: 'whatsapp', source })
  window.fbq?.('track', 'Contact', { source })
}
