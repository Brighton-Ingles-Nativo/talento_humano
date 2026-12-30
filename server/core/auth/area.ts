import { createError, type H3Event } from 'h3'
import { requireCompanySession } from './session'
import { organizationId } from '../companies/company'
import { usePrisma } from '../../utils/prisma'

export function rejectOperation(message: string, statusCode = 400): never {
  throw createError({ statusCode, message })
}

export function limaDay() {
  return new Date(new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10))
}

export async function areaSession(event: H3Event, area: string) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const today = limaDay()
  const admin = user.role?.permissions.admin === true
  const company = await usePrisma().company.findFirst({
    where: { id: companyId, active: true, ...(!admin && {
      employees: { some: { userId: user.id, contracts: { some: {
        area: { equals: area, mode: 'insensitive' }, branch: { active: true, companyId },
        startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }],
      } } } },
    }) },
    select: { legalName: true },
  })
  if (!company) rejectOperation('Sin acceso a ' + area + ' en esta empresa.', 403)
  return { companyId, userId: user.id, company: company.legalName, user }
}
