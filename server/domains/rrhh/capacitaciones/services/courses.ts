import { hrError } from '../../validation'
import { join } from 'node:path'
import { uploadsDirectory } from '../../../../core/storage/uploads'
import { extension, materialTypes } from '#shared/utils/courses'

export const courseContents = {
  orderBy: { position: 'asc' },
  select: {
    id: true, parentId: true, kind: true, position: true, title: true, content: true,
    materials: { orderBy: { createdAt: 'asc' }, select: { id: true, name: true, size: true } },
  },
} as const
export function materialPath(companyId: string, courseId: string, id: string, name: string) {
  const ext = extension(name)
  if (!Object.hasOwn(materialTypes, ext)) hrError('Formato no admitido.')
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
    if (error.code === 'P2002') hrError('Ya existe un curso con ese título.', 409)
    if (['P2025', 'P2034'].includes(String(error.code))) hrError('El curso cambió. Actualiza y vuelve a intentarlo.', 409)
  }
  throw error
}
