

export const publishedOpening = { status: 'PUBLICADA', branch: { active: true, company: { active: true } } } as const

export function applicationScope(companyId: string) {
  return { candidate: { companyId }, opening: { branch: { companyId } } }
}
