import { usePrisma } from '../../../../utils/prisma'
import { publishedOpening } from '../policies/application-scope'

export async function publicJobs() {
  const jobs = await usePrisma().opening.findMany({
    where: publishedOpening,
    select: {
      id: true, title: true, area: true, vacancies: true, filled: true, requirements: true,
      branch: { select: { name: true, company: { select: { legalName: true } } } },
    },
    orderBy: { publishedAt: 'desc' },
  })
  return jobs.map(({ filled, ...job }) => ({ ...job, vacancies: job.vacancies - filled }))
}
