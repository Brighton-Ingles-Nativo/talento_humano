export default defineEventHandler(() => usePrisma().opening.findMany({
  where: { status: 'PUBLICADA', branch: { active: true, company: { active: true } } },
  select: {
    id: true, title: true, area: true, vacancies: true, requirements: true,
    branch: { select: { name: true, company: { select: { legalName: true } } } },
  },
  orderBy: { publishedAt: 'desc' },
}))
