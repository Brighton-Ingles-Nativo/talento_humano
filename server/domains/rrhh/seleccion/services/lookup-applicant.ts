import { usePrisma } from '../../../../utils/prisma'
import { normalizeDniDate } from '#shared/utils/hiring'
import { applicationScope } from '../policies/application-scope'
import { dnipeuService } from '../../../../integrations/dniperu/dniperu-service'
import { buscarUbigeoInei } from '../../../../integrations/ubigeo/ubigeo-inei'

export async function lookupApplicant(companyId: string, id: string, body: Record<string, unknown>) {
  const { dni } = body ?? {}
  if (typeof dni !== 'string' || !/^\d{8}$/.test(dni)) throw createError({ statusCode: 400, message: 'Ingresa los ocho dígitos del DNI.' })
  const record = await usePrisma().application.findFirst({
    where: { id, ...applicationScope(companyId), status: 'SELECCIONADA' },
    select: { id: true },
  })
  if (!record) throw createError({ statusCode: 409, message: 'La postulación debe estar seleccionada.' })
  const person = await dnipeuService.get(dni).catch(() => null)
  if (!person || person.dni !== dni) throw createError({ statusCode: 502, message: 'No se obtuvieron datos del DNI.' })
  const location = person.ubigeo ? buscarUbigeoInei(person.ubigeo) : null
  return {
    fullName: [person.nombres, person.apellidoPaterno, person.apellidoMaterno].filter(Boolean).join(' ').trim(),
    birthDate: normalizeDniDate(person.fechaNacimiento),
    dniUbigeo: location?.ubigeo ?? '',
    location: location ? [location.departamento, location.provincia, location.distrito].join(' / ') : '',
  }
}
