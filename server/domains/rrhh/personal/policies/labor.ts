import { findCompanyEmployee } from '../repositories/employee'
import { hrError } from '../../validation'
import type { H3Event } from 'h3'
import { requireCompanySession } from '../../../../core/auth/session'
import { organizationId } from '../../../../core/companies/company'

export async function laborContext(event: H3Event) {
  const user = await requireCompanySession(event)
  const companyId = organizationId(event, 'companyId')
  const employee = await findCompanyEmployee(companyId, user.id)
  const manager = user.role?.permissions.admin === true || (!!employee && user.role?.permissions.rrhh === true)
  if (!manager && !employee) hrError('Acceso no disponible en esta empresa.', 403)
  return { companyId, user, employeeId: employee?.id, manager }
}
export const vacationDays = (start: Date, end: Date) => Math.round((+end - +start) / 86400000) + 1
