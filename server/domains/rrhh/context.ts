import { usePrisma } from '../../utils/prisma'
import type { H3Event } from 'h3'
import { requireCompanySession } from '../../core/auth/session'
import { organizationId } from '../../core/companies/company'
import { limaTime } from '#shared/utils/interviews'
import { hrError } from './validation'

export async function hrContext(event: H3Event) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  if (!await usePrisma().company.findFirst({ where: { id: companyId, active: true }, select: { id: true } })) {
    hrError('Empresa no disponible.', 404)
  }
  const today = new Date(limaTime(new Date()).slice(0, 10))
  const active = { startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }], branch: { companyId } }
  return { companyId, userId: user.id, active }
}
