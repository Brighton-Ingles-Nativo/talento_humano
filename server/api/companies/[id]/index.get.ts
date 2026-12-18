import { limaTime } from '#shared/utils/interviews'
import { companySelect, organizationId, requireCompanySession, serializeCompany } from '../../../utils/company'
import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async (event) => {
  await requireCompanySession(event)
  const today = new Date(limaTime(new Date()).slice(0, 10))
  const record = await usePrisma().company.findUnique({
    where: { id: organizationId(event) },
    select: {
      ...companySelect,
      branches: {
        orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
        include: {
          areas: {
            orderBy: { name: 'asc' },
            include: {
              contracts: {
                where: { startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }] },
                select: { employeeId: true },
              },
            },
          },
        },
      },
    },
  })
  if (!record) throw createError({ statusCode: 404, message: 'No se encontró la empresa.' })
  const branches = record.branches.map(({ areas, ...branch }) => ({
    ...branch,
    areas: areas.map(({ contracts, ...area }) => ({
      ...area,
      userCount: new Set(contracts.map(c => c.employeeId)).size,
    })),
  }))
  return { company: serializeCompany(record), branches }
})
