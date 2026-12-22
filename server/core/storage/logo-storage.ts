import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { companySelect, serializeCompany } from '../companies/company'
import { dirname } from 'node:path'
import { logoFile, logoRelativePath } from './uploads'
import { usePrisma } from '../../utils/prisma'

export async function replaceLogo(id: string, image: Buffer | null) {
  const db = usePrisma()
  const previous = await db.company.findUnique({ where: { id }, select: { logoPath: true } })
  if (!previous) throw createError({ statusCode: 404, message: 'Empresa no encontrada.' })
  const logoPath = image ? logoRelativePath(id, `logo-${randomUUID()}.webp`) : null
  if (image && logoPath) {
    await mkdir(dirname(logoFile(id, logoPath)), { recursive: true, mode: 0o700 })
    await writeFile(logoFile(id, logoPath), image, { flag: 'wx', mode: 0o600 })
  }
  const company = await db.company.update({
    where: { id, logoPath: previous.logoPath },
    data: { logoPath, logoUpdatedAt: logoPath ? new Date() : null },
    select: companySelect,
  }).catch(async (error) => {
    if (logoPath && !await db.company.count({ where: { id, logoPath } })) await rm(logoFile(id, logoPath), { force: true })
    throw error
  })
  if (previous.logoPath) await rm(logoFile(id, previous.logoPath), { force: true })
  return serializeCompany(company)
}
