import { findEvidence } from '../repositories/get-evidence'

export async function getEvidence(companyId: string, id: string) {
  const entry = await findEvidence(companyId, id)
  if (!entry?.path) throw createError({ statusCode: 404, message: 'Archivo no disponible.' })
  return entry.path
}
