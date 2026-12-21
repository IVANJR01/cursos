const VIDEO_HOSTS = ['youtube.com', 'www.youtube.com', 'youtu.be', 'player.vimeo.com', 'vimeo.com', 'www.vimeo.com']

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.toString()
  } catch {
    return null
  }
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
