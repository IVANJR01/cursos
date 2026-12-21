export function isInstitutionalProofPath(storagePath: string): boolean {
  return /^public\/[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$/i.test(storagePath.trim())
}
