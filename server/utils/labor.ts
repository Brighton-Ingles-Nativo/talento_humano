import type { H3Event } from 'h3'
import { organizationId, requireCompanySession } from './company'
import { courseError } from './courses'

export async function laborContext(event: H3Event) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const employee = await usePrisma().employee.findFirst({ where: { companyId, userId: user.id, company: { active: true } }, select: { id: true } })
  const manager = user.role?.permissions.admin === true || (!!employee && user.role?.permissions.rrhh === true)
  if (!manager && !employee) courseError('Acceso no disponible en esta empresa.', 403)
  return { companyId, user, employeeId: employee?.id, manager }
}
export const vacationDays = (start: Date, end: Date) => Math.round((+end - +start) / 86400000) + 1
