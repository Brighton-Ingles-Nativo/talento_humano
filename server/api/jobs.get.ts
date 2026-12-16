import { publishedOpening } from '../utils/applications'

export default defineEventHandler(() => usePrisma().opening.findMany({
  where: publishedOpening,
  select: {
    id: true, title: true, area: true, vacancies: true, requirements: true,
    branch: { select: { name: true, company: { select: { legalName: true } } } },
  },
  orderBy: { publishedAt: 'desc' },
}))
