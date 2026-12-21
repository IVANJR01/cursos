export type UtmFields = {
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_content: string
  utm_term: string
}

const KEY = 'tse-utm'

export function captureUtms(): UtmFields {
  const empty: UtmFields = {
    utm_source: '',
    utm_medium: '',
    utm_campaign: '',
    utm_content: '',
    utm_term: '',
  }
  if (typeof window === 'undefined') return empty

  const params = new URLSearchParams(window.location.search)
  const fromUrl: UtmFields = {
    utm_source: params.get('utm_source') ?? '',
    utm_medium: params.get('utm_medium') ?? '',
    utm_campaign: params.get('utm_campaign') ?? '',
    utm_content: params.get('utm_content') ?? '',
    utm_term: params.get('utm_term') ?? '',
  }
  const hasAny = Object.values(fromUrl).some(Boolean)
  try {
    if (hasAny) {
      sessionStorage.setItem(KEY, JSON.stringify(fromUrl))
      return fromUrl
    }
    const stored = sessionStorage.getItem(KEY)
    if (stored) return { ...empty, ...JSON.parse(stored) }
  } catch {
    /* ignore */
  }
  return fromUrl
}
