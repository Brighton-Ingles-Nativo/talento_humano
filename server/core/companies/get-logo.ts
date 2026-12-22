import { readFile } from 'node:fs/promises'
import { logoFile } from '../storage/uploads'
import { usePrisma } from '../../utils/prisma'

export async function getLogo(id: string) {
  const company = await usePrisma().company.findUnique({ where: { id }, select: { logoPath: true } })
  if (!company?.logoPath) throw createError({ statusCode: 404, message: 'La empresa no tiene un logo.' })
  return readFile(logoFile(id, company.logoPath)).catch(() => { throw createError({ statusCode: 404, message: 'Logo no disponible.' }) })
}
