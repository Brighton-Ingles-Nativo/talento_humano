import { handleOrganizationError, organizationId, readBranchInput, requireCompanySession } from '../../../../utils/company'
import { usePrisma } from '../../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const data = await readBranchInput(event)
  try {
    const branch = await usePrisma().$transaction(async (tx) => {
      // Serializa cambios de sede principal por empresa, incluso con solicitudes concurrentes.
      const companies = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`
      if (!companies.length) throw createError({ statusCode: 404, message: 'No se encontró la empresa.' })
      if (data.isMain) await tx.branch.updateMany({ where: { companyId, isMain: true }, data: { isMain: false } })
      return tx.branch.create({ data: { ...data, companyId } })
    })
    setResponseStatus(event, 201)
    return branch
  }
  catch (error) { handleOrganizationError(error, 'branch') }
})
