import { laborContext } from '../../../utils/labor'
import { recipientScope } from '../../../utils/communications'
import { courseError } from '../../../utils/courses'
import type { SurveyItem, NoticeFile } from '#shared/utils/communications'

export default defineEventHandler(async (event) => {
  const { manager, companyId, employeeId } = await laborContext(event)
  const { kind, view } = getQuery(event)
  const manage = view === 'manage'
  if (manage && !manager) courseError('Se requiere acceso de RRHH.', 403)
  if (kind !== 'survey' && kind !== 'notice') courseError('Tipo inválido.')
  const db = usePrisma()
  const active = recipientScope(companyId)
  const [workers, activities, posts] = await Promise.all([
    manage ? db.employee.findMany({
      where: { companyId, contracts: { some: active } }, orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, dni: true, contracts: { where: active, orderBy: { startDate: 'desc' }, take: 1,
        select: { branch: { select: { name: true } }, area: true, position: true } } },
    }) : [],
    manage && kind === 'survey' ? db.wellnessActivity.findMany({ where: { companyId }, select: { id: true, title: true }, orderBy: { date: 'desc' } }) : [],
    !manage && !employeeId ? [] : db.publication.findMany({
      where: { companyId, kind, ...(!manage && { start: { lte: new Date() }, recipients: { some: { employeeId } } }) },
      orderBy: { start: 'desc' },
      include: {
        activity: { select: { title: true } },
        recipients: { where: manage ? {} : { employeeId }, select: { done: true, readAt: true, employeeId: true, employee: { select: { fullName: true } } } },
        responses: manage ? { select: { employeeId: true, answers: true }, orderBy: { id: 'asc' } } : false,
      },
    }),
  ])
  return {
    workers: workers.map(w => ({ id: w.id, name: w.fullName, dni: w.dni, ...w.contracts[0]!, branch: w.contracts[0]!.branch.name })),
    activities,
    posts: posts.map(p => ({
      ...p, questions: p.questions as unknown as SurveyItem[], files: p.files as unknown as NoticeFile[],
      total: p.recipients.length, done: p.recipients.filter(r => r.done).length,
      recipients: manage && !p.anonymous ? p.recipients : [],
      responses: manage ? p.responses : [],
    })),
  }
})
