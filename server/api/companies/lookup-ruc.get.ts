import type { CompanyRucData } from '#shared/types/company'
import { requireCompanySession } from '../../utils/company'
import { RucService } from '../../utils/ruc-search'

const service = new RucService()

export default defineEventHandler(async (event): Promise<CompanyRucData> => {
  await requireCompanySession(event)
  const ruc = getQuery(event).ruc
  if (typeof ruc !== 'string' || !/^\d{11}$/.test(ruc)) {
    throw createError({ statusCode: 422, message: 'Ingresa un RUC de 11 dígitos.' })
  }
  try {
    const company = await service.get(ruc)
    if (company.ruc !== ruc) throw new Error('La respuesta no corresponde al RUC consultado.')
    return {
      ruc, legalName: company.razonSocial, tradeName: company.nombreComercial || null,
      address: company.direccion || null, department: company.departamento || null,
      province: company.provincia || null, district: company.distrito || null,
    }
  }
  catch (error) {
    const missing = error instanceof Error && 'statusCode' in error && error.statusCode === 404
    throw createError({
      statusCode: missing ? 404 : 503,
      message: missing ? 'No se encontró este RUC. Verifica el número o completa los datos manualmente.'
        : 'No se pudo consultar el RUC. Reintenta o completa los datos manualmente.',
    })
  }
})
