const KEY = 'tse-matricula'

/** Curso em que a pessoa parou para criar a conta. Fica neste aparelho até a matrícula começar. */
export function rememberEnrollment(slug: string) {
  try {
    localStorage.setItem(KEY, slug)
  } catch {
    /* navegação privada */
  }
}

export function forgetEnrollment() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* navegação privada */
  }
}

export function pendingEnrollmentPath(): string | null {
  try {
    const slug = localStorage.getItem(KEY) ?? ''
    return /^[a-z0-9-]{1,80}$/.test(slug) ? `/matricula/${slug}` : null
  } catch {
    return null
  }
}
