import { publishedOpening } from '../utils/applications'

export default defineEventHandler(async () => {
  const jobs = await usePrisma().opening.findMany({
    where: publishedOpening,
    select: {
      id: true, title: true, area: true, vacancies: true, filled: true, requirements: true,
      branch: { select: { name: true, company: { select: { legalName: true } } } },
    },
    orderBy: { publishedAt: 'desc' },
  })
  return jobs.map(({ filled, ...job }) => ({ ...job, vacancies: job.vacancies - filled }))
})
