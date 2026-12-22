import type { readBranchInput } from './company'
import { handleOrganizationError } from './company'
import { usePrisma } from '../../utils/prisma'

export async function createBranch(companyId: string, data: Awaited<ReturnType<typeof readBranchInput>>) {
  try {
    const branch = await usePrisma().$transaction(async (tx) => {
      // Serializa cambios de sede principal por empresa, incluso con solicitudes concurrentes.
      const companies = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`
      if (!companies.length) throw createError({ statusCode: 404, message: 'No se encontró la empresa.' })
      if (data.isMain) await tx.branch.updateMany({ where: { companyId, isMain: true }, data: { isMain: false } })
      return tx.branch.create({ data: { ...data, companyId } })
    })
    return branch
  }
  catch (error) { handleOrganizationError(error, 'branch') }
}
