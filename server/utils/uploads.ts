import { join, resolve } from 'node:path'

export const uploadsDirectory = resolve(process.env.NUXT_UPLOADS_DIR || 'uploads')

function checkedId(id: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Identificador de archivo inválido')
  return id
}

export function logoRelativePath(companyId: string, filename: string) {
  if (!/^logo-[a-f0-9-]{36}\.webp$/i.test(filename)) throw new Error('Nombre de logo inválido')
  return `company/${checkedId(companyId)}/logo/${filename}`
}

export function logoFile(companyId: string, storedPath: string) {
  const name = storedPath.split('/').pop()!
  if (storedPath !== logoRelativePath(companyId, name)) throw new Error('Ruta de logo inválida')
  return join(uploadsDirectory, storedPath)
}

export function profileDirectory(userId: string) {
  return join(uploadsDirectory, 'usuarios', checkedId(userId), 'perfil')
}

export function resumeRelativePath(companyId: string, id: string) {
  return `company/${checkedId(companyId)}/postulaciones/${checkedId(id)}/cv.pdf`
}
