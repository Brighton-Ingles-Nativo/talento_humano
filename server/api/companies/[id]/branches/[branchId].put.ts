import { handleOrganizationError, organizationId, readBranchInput, requireCompanySession } from '../../../../utils/company'
import { usePrisma } from '../../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const companyId = organizationId(event)
  const id = organizationId(event, 'branchId')
  const data = await readBranchInput(event)
  try {
    return await usePrisma().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`
      const branch = await tx.branch.findFirst({ where: { id, companyId }, select: { id: true } })
      if (!branch) throw createError({ statusCode: 404, message: 'No se encontró la sede en esta empresa.' })
      if (data.isMain) await tx.branch.updateMany({ where: { companyId, isMain: true, id: { not: id } }, data: { isMain: false } })
      return tx.branch.update({ where: { id, companyId }, data })
    })
  }
  catch (error) { handleOrganizationError(error, 'branch') }
})
