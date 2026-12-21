import { courseContext, courseError, courseText } from '../../../utils/courses'
import { examId as validId } from '../../../utils/academic'
import { limaTime } from '#shared/utils/interviews'
import { reviewResult, type ReviewQuestion } from '#shared/utils/performance'

function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) courseError('Revisa la fecha.')
  const d = new Date(value)
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== value) courseError('Fecha inválida.')
  return d
}
function integer(n: unknown, min: number, max: number) {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) courseError('El valor debe estar entre ' + min + ' y ' + max + '.')
  return n
}
export default defineEventHandler(async (event) => {
  const { companyId, userId, active } = await courseContext(event)
  const today = active.startDate.lte
  const b = await readBody(event)
  const action = b?.action
  try {
    return await usePrisma().$transaction(async (tx) => {
      if (action === 'period') {
        const title = courseText(b.title, 150)
        const start = date(b.start)
        const end = date(b.end)
        if (start > end) courseError('El inicio debe ser anterior o igual al cierre.')
        if (!b.id) return tx.reviewPeriod.create({ data: { companyId, title, start, end }, select: { id: true } })
        const id = validId(b.id)
        const period = await tx.reviewPeriod.findFirst({ where: { id, companyId }, include: { reviews: { select: { selfAt: true, managerAt: true, upward: { select: { sentAt: true } } } } } })
        if (!period) courseError('Periodo no disponible.', 404)
        for (const r of period.reviews) {
          for (const submitted of [r.selfAt, r.managerAt, ...r.upward.map(a => a.sentAt)]) {
            if (!submitted) continue
            const day = date(limaTime(submitted).slice(0, 10))
            if (day < start || day > end) courseError('Las fechas deben incluir las respuestas ya recibidas.')
          }
        }
        return tx.reviewPeriod.update({ where: { id }, data: { title, start, end }, select: { id: true } })
      }
      if (action === 'form') {
        const title = courseText(b.title, 150)
        if (!Array.isArray(b.questions) || !b.questions.length || b.questions.length > 60) courseError('Agrega de 1 a 60 preguntas.')
        const questions: ReviewQuestion[] = b.questions.map((q: ReviewQuestion) => ({
          competency: courseText(q?.competency, 100), prompt: courseText(q?.prompt, 500), weight: integer(q?.weight, 1, 100),
        }))
        if (b.id) return tx.reviewForm.update({
          where: { id: validId(b.id), companyId, reviews: { none: {} } }, data: { title, questions }, select: { id: true },
        })
        return tx.reviewForm.create({ data: { companyId, title, questions }, select: { id: true } })
      }
      if (action === 'assign') {
        const periodId = validId(b.periodId)
        const formId = validId(b.formId)
        const period = await tx.reviewPeriod.findFirst({ where: { id: periodId, companyId } })
        if (!period || period.end < today) courseError('Selecciona un periodo vigente o futuro.')
        if (!await tx.reviewForm.findFirst({ where: { id: formId, companyId } })) courseError('Formulario no disponible.')
        if (!Array.isArray(b.employees) || !b.employees.length) courseError('Selecciona trabajadores.')
        const ids: string[] = b.employees.map(validId)
        const upward = b.mode === 'upward'
        const selfWeight = upward ? 100 : integer(b.selfWeight, 0, 100)
        const objective = courseText(b.objective, 1000, true)
        const employees = await tx.employee.findMany({
          where: { companyId, id: { in: ids }, contracts: { some: active } },
          select: { id: true, contracts: { where: active, take: 1, orderBy: { startDate: 'desc' }, include: { branch: { select: { name: true } } } } },
        })
        if (employees.length !== ids.length) courseError('Revisa la vigencia de los contratos.')
        const rows = employees.map(e => {
          const c = e.contracts[0]!
          const supervisorId = selfWeight === 100 ? null : b.supervisorId ? validId(b.supervisorId) : c.supervisorId
          if (selfWeight < 100 && (!supervisorId || supervisorId === e.id)) courseError('Cada trabajador necesita un superior distinto de sí mismo.')
          return { periodId, formId, employeeId: e.id, supervisorId, selfWeight, objective, branch: c.branch.name, area: c.area, position: c.position }
        })
        const supervisors = [...new Set(rows.flatMap(r => r.supervisorId ? [r.supervisorId] : []))]
        if (supervisors.length !== await tx.employee.count({ where: { companyId, id: { in: supervisors }, contracts: { some: active } } })) courseError('El superior debe tener contrato vigente.')
        if (selfWeight < 100 && b.supervisorId) {
          await tx.employmentContract.updateMany({ where: { id: { in: employees.map(e => e.contracts[0]!.id) } }, data: { supervisorId: validId(b.supervisorId) } })
        }
        if (upward) {
          const reports = await tx.employee.findMany({ where: { companyId, contracts: { some: active } }, select: {
            id: true, contracts: { where: active, orderBy: { startDate: 'desc' }, take: 1, select: { supervisorId: true } },
          } })
          for (const row of rows) {
            const evaluators = reports.filter(e => e.id !== row.employeeId && e.contracts[0]?.supervisorId === row.employeeId)
            if (!evaluators.length) courseError('El jefe seleccionado no tiene subordinados con contrato vigente.')
            await tx.workerReview.create({ data: { ...row, selfWeight: 0, upward: { create: evaluators.map(e => ({ employeeId: e.id })) } } })
          }
        }
        else await tx.workerReview.createMany({ data: rows })
        return { id: periodId }
      }
      const id = validId(b?.id)
      const review = await tx.workerReview.findFirst({ where: { id, period: { companyId } }, include: { period: true, form: true, upward: true } })
      if (!review) courseError('Evaluación no disponible.', 404)
      const questions = review.form.questions as unknown as ReviewQuestion[]
      const select = { id: true } as const
      if (action === 'remove') {
        if (review.selfAt || review.managerAt || review.upward.some(a => a.sentAt)) courseError('La evaluación ya tiene respuestas.')
        return tx.workerReview.delete({ where: { id, version: review.version }, select })
      }
      if (action === 'answer') {
        if (today < review.period.start || today > review.period.end) courseError('Fuera del periodo de evaluación.')
        const me = await tx.employee.findFirst({ where: { companyId, userId, contracts: { some: active } } })
        if (review.upward.length) {
          const answer = review.upward.find(a => a.employeeId === me?.id)
          if (!answer) courseError('Esta evaluación no está asignada a tu cuenta.', 403)
          if (answer.sentAt) courseError('La evaluación ya fue enviada.', 409)
          if (!Array.isArray(b.scores) || b.scores.length !== questions.length) courseError('Responde todas las preguntas.')
          await tx.upwardAnswer.update({ where: { reviewId_employeeId: { reviewId: id, employeeId: answer.employeeId }, sentAt: null },
            data: { sentAt: new Date(), scores: b.scores.map((s: unknown) => integer(s, 1, 5)), comment: courseText(b.comment, 2000, true) } })
          return tx.workerReview.update({ where: { id }, data: { version: { increment: 1 } }, select })
        }
        const self = me?.id === review.employeeId && review.selfWeight > 0
        if (!me || (!self && me.id !== review.supervisorId)) courseError('Esta evaluación no está asignada a tu cuenta.', 403)
        if (self ? review.selfAt : review.managerAt) courseError('La evaluación ya fue enviada.', 409)
        if (!Array.isArray(b.scores) || b.scores.length !== questions.length) courseError('Responde todas las preguntas.')
        const scores = b.scores.map((s: unknown) => integer(s, 1, 5))
        const comment = courseText(b.comment, 2000, true)
        return tx.workerReview.update({ where: { id, version: review.version }, select, data: {
          version: { increment: 1 },
          ...self ? { selfScores: scores, selfComment: comment, selfAt: new Date() } : { managerScores: scores, managerComment: comment, managerAt: new Date() },
        } })
      }
      if (action === 'follow') {
        if (!reviewResult(questions, review)) courseError('Todavía faltan respuestas.')
        const plan = courseText(b.plan, 2000, true)
        const deadline = plan ? date(b.deadline) : null
        const feedback = courseText(b.feedback, 2000, true)
        const decision = courseText(b.decision, 1000, true)
        const reviewer = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, username: true } })
        const continuity = b.continuity || review.continuity || null
        if (continuity && !['CONTINUA', 'NO_CONTINUA'].includes(continuity)) courseError('Decisión de continuidad inválida.')
        if (review.continuity && review.continuity !== continuity) courseError('La decisión ya se registró.')
        if (decision && !review.decision && !continuity) courseError('Selecciona la decisión sobre la continuidad.')
        if (review.decision && decision !== review.decision) courseError('La decisión ya se registró.')
        return tx.workerReview.update({ where: { id, version: integer(b.version, 1, 2147483647) }, select, data: {
          plan, deadline, feedback, resolved: !!plan && b.resolved === true, version: { increment: 1 },
          ...continuity && !review.continuity ? { continuity, decision, reviewedAt: new Date(), reviewedBy: reviewer.name || reviewer.username } : {},
        } })
      }
      courseError('Acción no disponible.')
    }, { isolationLevel: 'Serializable' })
  }
  catch (err) {
    if (err && typeof err === 'object' && 'code' in err) {
      if (err.code === 'P2002') courseError(action === 'assign' ? 'Ya existe una evaluación para ese trabajador en el periodo.' : 'El nombre ya existe.', 409)
      if (['P2025', 'P2034'].includes(String(err.code))) courseError('El registro cambió o está en uso. Actualiza y vuelve a intentarlo.', 409)
    }
    throw err
  }
})
