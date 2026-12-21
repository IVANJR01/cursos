const VIDEO_HOSTS = ['youtube.com', 'www.youtube.com', 'youtu.be', 'player.vimeo.com', 'vimeo.com', 'www.vimeo.com']

const SECRET_CONFIG_KEYS = [
  'access_token',
  'secret',
  'secret_key',
  'api_key',
  'private_key',
  'webhook_secret',
  'client_secret',
  'service_role',
  'mp_access_token',
  'mp_webhook_secret',
]

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.toString()
  } catch {
    return null
  }
}

/** Links de checkout: só https://. Recusa javascript: e http://. */
export function safeCheckoutUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!/^https:\/\//i.test(trimmed)) return null
  if (/javascript:/i.test(trimmed)) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:') return null
    if (url.username || url.password) return null
    if (!url.hostname) return null
    return url.toString()
  } catch {
    return null
  }
}

function keyLooksSecret(key: string): boolean {
  const normalized = key.trim().toLowerCase()
  if (SECRET_CONFIG_KEYS.includes(normalized)) return true
  return (
    normalized.includes('access_token')
    || normalized.includes('api_key')
    || normalized.includes('secret_key')
    || normalized.includes('webhook_secret')
    || normalized.includes('client_secret')
    || normalized.includes('private_key')
    || normalized.includes('service_role')
  )
}

/** Recusa nomes de campo secreto em public_config, inclusive aninhados. */
export function publicConfigHasSecretKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((item) => publicConfigHasSecretKeys(item))
  if (!value || typeof value !== 'object') return false
  return Object.entries(value as Record<string, unknown>).some(([key, child]) => (
    keyLooksSecret(key) || publicConfigHasSecretKeys(child)
  ))
}

export function videoEmbedUrl(value: string): string | null {
  const safe = safeHttpUrl(value)
  if (!safe) return null
  const url = new URL(safe)
  if (!VIDEO_HOSTS.includes(url.hostname)) return null
  if (url.hostname === 'youtu.be') {
    const id = url.pathname.replace('/', '')
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null
  }
  if (url.hostname.includes('youtube.com')) {
    const id = url.searchParams.get('v') ?? ''
    return /^[\w-]{6,}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null
  }
  if (url.hostname.includes('vimeo.com')) {
    const id = url.pathname.split('/').filter(Boolean).pop() ?? ''
    return /^\d{6,}$/.test(id) ? `https://player.vimeo.com/video/${id}` : null
  }
  return null
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Markdown mínimo: escapa HTML e só aceita negrito e links http(s). */
export function renderSafeMarkdown(source: string): string {
  const escaped = escapeHtml(source)
  const withBold = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  const withLinks = withBold.replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, (_match: string, label: string, href: string) => {
    const safe = safeHttpUrl(href)
    return safe ? `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>` : label
  })
  return withLinks
    .split(/\n{2,}/)
    .map((block: string) => `<p>${block.replace(/\n/g, '<br />')}</p>`)
    .join('')
}
