export const stages = {
  PENDIENTE: 'Pendiente',
  APROBADA: 'Aprobada',
  PUBLICADA: 'Publicada',
  CERRADA: 'Cerrada',
} as const

export type Stage = keyof typeof stages

export function previousStage(row: { approvedAt: Date | string | null, publishedAt: Date | string | null }): Stage {
  if (row.publishedAt) return 'PUBLICADA'
  return row.approvedAt ? 'APROBADA' : 'PENDIENTE'
}

export const transitions: Record<Stage, Stage[]> = {
  PENDIENTE: ['APROBADA', 'CERRADA'],
  APROBADA: ['PUBLICADA', 'CERRADA'],
  PUBLICADA: ['CERRADA'],
  CERRADA: [],
}

export function parseOpening(input: Record<string, unknown>) {
  const clean = (value: unknown) => typeof value === 'string' ? value.trim() : ''
  const title = clean(input.title)
  const area = clean(input.area)
  const requirements = clean(input.requirements)
  const vacancies = input.vacancies
  if (!title || title.length > 150 || !area || area.length > 120 || !requirements || requirements.length > 5000
    || typeof vacancies !== 'number' || !Number.isSafeInteger(vacancies) || vacancies < 1 || vacancies > 2147483647) return null
  return { title, area, requirements, vacancies }
}
