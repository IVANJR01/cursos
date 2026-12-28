export const MIN_PASSWORD_LENGTH = 8

export type RecoveryLink = 'valid' | 'expired' | null

/** Lê o retorno do e-mail de recuperação, antes de o cliente do Supabase limpar o endereço. */
export function readRecoveryLink(hash: string, pathname: string): RecoveryLink {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.get('type') === 'recovery' && params.get('access_token')) return 'valid'
  if (params.get('error') && pathname.replace(/\/$/, '') === '/recuperar-senha') return 'expired'
  return null
}

export function newPasswordError(password: string, confirmation: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`
  if (password !== confirmation) return 'As duas senhas não são iguais.'
  return null
}

export function updatePasswordErrorMessage(code: string | undefined): string {
  if (code === 'same_password') return 'A nova senha precisa ser diferente da atual.'
  if (code === 'weak_password') return 'Essa senha é fraca. Use letras, números e pelo menos 8 caracteres.'
  return 'Não foi possível salvar a senha. O link pode ter vencido. Peça um novo.'
}
