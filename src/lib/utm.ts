export type Attribution = {
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_content: string
  utm_term: string
  fbclid: string
  gclid: string
}

const KEY = 'tse-attribution'

const empty = (): Attribution => ({
  utm_source: '',
  utm_medium: '',
  utm_campaign: '',
  utm_content: '',
  utm_term: '',
  fbclid: '',
  gclid: '',
})

function readStored(): Attribution | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    return { ...empty(), ...JSON.parse(raw) }
  } catch {
    return null
  }
}

/** Grava a origem só na primeira entrada. Navegações seguintes reutilizam o valor. */
export function captureUtms(): Attribution {
  if (typeof window === 'undefined') return empty()
  const stored = readStored()
  if (stored) return stored

  const params = new URLSearchParams(window.location.search)
  const first: Attribution = {
    utm_source: params.get('utm_source') ?? '',
    utm_medium: params.get('utm_medium') ?? '',
    utm_campaign: params.get('utm_campaign') ?? '',
    utm_content: params.get('utm_content') ?? '',
    utm_term: params.get('utm_term') ?? '',
    fbclid: params.get('fbclid') ?? '',
    gclid: params.get('gclid') ?? '',
  }
  try {
    sessionStorage.setItem(KEY, JSON.stringify(first))
  } catch {
    /* ignore */
  }
  return first
}
