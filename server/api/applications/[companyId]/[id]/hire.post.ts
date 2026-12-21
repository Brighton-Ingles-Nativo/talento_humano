import { randomBytes, randomUUID } from 'node:crypto'
import { parseHire } from '#shared/utils/hiring'
import { buscarUbigeoInei } from '../../../../utils/ubigeo-inei'
import { hashPassword, hashToken } from '../../../../utils/auth'
import { openingContext } from '../../../../utils/openings'
import { organizationId } from '../../../../utils/company'
import { checkPeriod } from '../../../../utils/period-lock'
import { applicationScope } from '../../../../utils/applications'

function conflict(message: string): never {
  throw createError({ statusCode: 409, message })
}

export default defineEventHandler(async (event) => {
  const { companyId, userId } = await openingContext(event)
  const id = organizationId(event)
  const body = await readBody(event)
  const fields = parseHire(body ?? {})
  if (fields?.dniUbigeo && !buscarUbigeoInei(fields.dniUbigeo)) throw createError({ statusCode: 400, message: 'El ubigeo no figura en el catálogo INEI.' })
  if (!fields || body.confirmed !== true) throw createError({ statusCode: 400, message: 'Revisa los datos personales y las condiciones del contrato.' })
  const activation = randomBytes(32).toString('hex')
  const passwordHash = body.accountId === null ? await hashPassword(randomBytes(32).toString('hex')) : null
  try {
    return await usePrisma().$transaction(async (tx) => {
      const application = await tx.application.findFirst({
        where: { id, ...applicationScope(companyId), status: 'SELECCIONADA' },
        select: {
          fullName: true, phone: true, candidate: { select: { email: true } },
          opening: { select: { id: true, title: true, area: true, branchId: true, vacancies: true, filled: true, status: true } },
        },
      })
      if (!application) conflict('Solo puedes contratar desde una postulación seleccionada.')
      await checkPeriod(tx, companyId, new Date(fields.startDate), fields.endDate ? new Date(fields.endDate) : null)
      const { opening, candidate: { email }, phone } = application
      const fullName = fields.fullName ?? application.fullName
      if (opening.title !== body.position || opening.area !== body.area || opening.branchId !== body.branchId) {
        conflict('La convocatoria cambió. Actualiza la ficha antes de continuar.')
      }
      if (opening.filled >= opening.vacancies) conflict('No quedan plazas disponibles.')
      const completed = opening.filled + 1 === opening.vacancies
      const reserved = await tx.opening.updateMany({
        where: { ...opening, branch: { companyId, active: true, company: { active: true } } },
        data: {
          filled: { increment: 1 },
          ...(completed && opening.status !== 'CERRADA' ? { status: 'CERRADA' as const, closedAt: new Date() } : {}),
        },
      })
      if (!reserved.count) conflict('Revisa la sede y las vacantes disponibles.')
      const existing = await tx.user.findUnique({
        where: { email }, select: { id: true, active: true, employees: { select: { dni: true, companyId: true } } },
      })
      if ((existing?.id ?? null) !== body.accountId) conflict('La cuenta asociada cambió. Vuelve a abrir el formulario.')
      if (existing && !existing.active) conflict('La cuenta existente está inactiva.')
      if (existing?.employees.some(employee => employee.dni !== fields.dni)) conflict('El DNI no corresponde a la cuenta existente.')
      if (existing?.employees.some(employee => employee.companyId === companyId)) conflict('Ya existe un legajo para esta cuenta en la empresa.')
      if (await tx.employee.findUnique({ where: { companyId_dni: { companyId, dni: fields.dni } }, select: { id: true } })) {
        conflict('Ya existe un legajo para este DNI en la empresa.')
      }
      const user = existing ?? await tx.user.create({
        data: {
          email, name: fullName, username: 'personal_' + randomUUID(), passwordHash: passwordHash!,
          role: { connect: { name: 'user' } },
          activationHash: hashToken(activation), activationUntil: new Date(Date.now() + 48 * 3600000),
        },
        select: { id: true },
      })
      const employee = await tx.employee.create({
        data: {
          companyId, userId: user.id, fullName, phone, dni: fields.dni, address: fields.address,
          birthDate: new Date(fields.birthDate), dniUbigeo: fields.dniUbigeo,
          contracts: { create: {
            applicationId: id, branchId: opening.branchId, area: opening.area, position: opening.title,
            contractType: fields.contractType, startDate: new Date(fields.startDate),
            endDate: fields.endDate ? new Date(fields.endDate) : null, monthlySalary: fields.monthlySalary,
          } },
        },
        select: { id: true },
      })
      const courses = await tx.course.findMany({
        where: { companyId, status: 'PUBLICADO', areas: { some: { branchId: opening.branchId, name: opening.area } } },
        select: { id: true },
      })
      await tx.courseEnrollment.createMany({
        data: courses.map(course => ({ courseId: course.id, employeeId: employee.id, automatic: true })),
        skipDuplicates: true,
      })
      await tx.application.update({
        where: { id, status: 'SELECCIONADA' },
        data: {
          status: 'CONTRATADA',
          history: { create: { authorId: userId, status: 'CONTRATADA', note: 'Alta laboral y contrato registrados.' } },
        },
        select: { id: true },
      })
      return { employeeId: employee.id, activation: existing ? null : activation, completed }
    }, { isolationLevel: 'Serializable' })
  }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && ['P2002', 'P2034', 'P2025'].includes(String(error.code))) {
      conflict('Los datos cambiaron o ya existe un registro. Actualiza la ficha.')
    }
    throw error
  }
})
