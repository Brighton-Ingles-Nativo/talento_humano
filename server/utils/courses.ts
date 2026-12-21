import type { H3Event } from 'h3'
import { join } from 'node:path'
import { organizationId, requireCompanySession } from './company'
import { uploadsDirectory } from './uploads'
import { limaTime } from '#shared/utils/interviews'
import { extension, materialTypes } from '#shared/utils/courses'

export function courseError(message: string, statusCode = 400): never {
  throw createError({ message, statusCode })
}
export async function courseContext(event: H3Event) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  if (!await usePrisma().company.findFirst({ where: { id: companyId, active: true }, select: { id: true } })) {
    courseError('Empresa no disponible.', 404)
  }
  const today = new Date(limaTime(new Date()).slice(0, 10))
  const active = { startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }], branch: { companyId } }
  return { companyId, userId: user.id, active }
}
export const courseContents = {
  orderBy: { position: 'asc' },
  select: {
    id: true, parentId: true, kind: true, position: true, title: true, content: true,
    materials: { orderBy: { createdAt: 'asc' }, select: { id: true, name: true, size: true } },
  },
} as const
export function courseText(value: unknown, max: number, optional = false) {
  const s = typeof value === 'string' ? value.trim() : ''
  if ((!optional && !s) || s.length > max) courseError('Revisa los campos obligatorios y su longitud.')
  return s
}
export function materialPath(companyId: string, courseId: string, id: string, name: string) {
  const ext = extension(name)
  if (!Object.hasOwn(materialTypes, ext)) courseError('Formato no admitido.')
  const relative = 'company/' + companyId + '/capacitaciones/' + courseId + '/' + id + '.' + ext
  return { relative, absolute: join(uploadsDirectory, relative) }
}
export function validMaterial(name: string, data: Buffer) {
  switch (extension(name)) {
    case 'pdf': return data.subarray(0, 5).toString() === '%PDF-'
    case 'mp4': return data.subarray(4, 8).toString() === 'ftyp'
    case 'webm': return data.subarray(0, 4).toString('hex') === '1a45dfa3'
    case 'docx': return data.subarray(0, 4).toString('hex') === '504b0304' && data.includes('word/document.xml')
    case 'pptx': return data.subarray(0, 4).toString('hex') === '504b0304' && data.includes('ppt/presentation.xml')
    default: return false
  }
}
export function courseConflict(error: unknown): never {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'P2002') courseError('Ya existe un curso con ese título.', 409)
    if (['P2025', 'P2034'].includes(String(error.code))) courseError('El curso cambió. Actualiza y vuelve a intentarlo.', 409)
  }
  throw error
}
