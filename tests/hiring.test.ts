import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import test from 'node:test'
import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { uploadsDirectory } from '../server/core/storage/uploads'
import { usePrisma, disconnectPrisma } from '../server/utils/prisma'
import { normalizeDniDate, parseHire } from '../shared/utils/hiring.ts'
import { calendarFor, type Planner } from '../shared/utils/schedules.ts'
import { attendanceTemplate, readAttendance } from '../app/utils/attendanceExcel.ts'
import { clockNames, measure } from '../shared/utils/attendance.ts'
import ExcelJS from 'exceljs'
import { exportTareo } from '../app/utils/tareoExcel.ts'
import { closingConditions, periodDates } from '../shared/utils/tareo.ts'
import { DniperuService } from '../server/integrations/dniperu/dniperu-service'
import { buscarUbigeoInei } from '../server/integrations/ubigeo/ubigeo-inei'
import { removeEmptyTestDirectory } from './upload-cleanup.ts'
import { learningSummary } from '../shared/utils/learning.ts'

test('el avance de lecciones distingue la aprobación del curso y conserva el primer aprobado', () => {
  const lesson = '2026-01-01T10:00:00Z'
  const gradedAt = '2026-01-03T10:00:00Z'
  const attempt = { score: 70, submittedAt: '2026-01-02T10:00:00Z', gradedAt }
  const exam = { enabled: true, required: true, minimum: 70, attempts: [attempt] }
  assert.equal(learningSummary([], []).finished, undefined)
  assert.equal(learningSummary([lesson, null], [exam]).percent, 50)
  assert.equal(learningSummary([lesson], []).finished, lesson)
  assert.equal(learningSummary([lesson], [{ ...exam, required: false, attempts: [] }]).finished, lesson)
  assert.equal(learningSummary([lesson], [{ ...exam, attempts: [] }]).finished, undefined)
  assert.equal(learningSummary([lesson], [{ ...exam, attempts: [{ ...attempt, score: null }] }]).missing, 1)
  assert.equal(learningSummary([lesson], [{ ...exam, minimum: 80 }]).finished, undefined)
  const result = learningSummary([lesson], [
    { ...exam, attempts: [{ ...attempt, score: 90, gradedAt: '2026-01-04T10:00:00Z' }, attempt] },
    { ...exam, enabled: false, attempts: [] },
    { ...exam, required: false, attempts: [{ ...attempt, score: 50 }] },
  ])
  assert.equal(result.finished, gradedAt)
  assert.equal(result.average, 70)
})

async function checkTraining(base: string, companyId: string, token: string, employeeId: string) {
  const url = base + '/api/rrhh/capacitaciones/courses/' + companyId
  const headers = { authorization: 'Bearer ' + token }
  const catalog = () => fetch(url, { headers }).then(r => r.json())
  const mine = () => fetch(url + '/mine', { headers }).then(r => r.json())
  const write = async (body: object, expected = 200) => {
    const current = (await catalog()).courses[0]
    const result = await fetch(url, {
      headers: { ...headers, 'content-type': 'application/json' }, method: 'POST',
      body: JSON.stringify({ id: current?.id, version: current?.version, ...body }),
    })
    assert.equal(result.status, expected, (await result.text()).slice(0, 180))
  }
  assert.equal((await fetch(url)).status, 401)
  assert.equal((await fetch(url.replace(companyId, randomUUID()), { headers })).status, 404)
  const areaIds = (await catalog()).areas.map((a: { id: string }) => a.id)
  assert.equal(areaIds.length, 2)
  const courseFields = { title: 'Inducción temporal', category: 'Inducción' }
  await write({ action: 'create', ...courseFields, areaIds: [...areaIds, randomUUID()] }, 400)
  await write({ action: 'create', ...courseFields, areaIds })
  assert.deepEqual((await catalog()).courses[0].areas.map((a: { id: string }) => a.id), areaIds)
  const publish = { action: 'status', status: 'PUBLICADO' }
  const assign = { action: 'assign', employees: [employeeId] }
  await write(publish, 400)
  await write(assign, 409)
  await write({ action: 'addNode', kind: 'MODULO', title: 'Bienvenida' })
  const parentId = (await catalog()).courses[0].nodes[0].id
  await write({ action: 'addNode', kind: 'MODULO', parentId, title: 'Nivel inválido' }, 400)
  await write({ action: 'addNode', kind: 'LECCION', parentId, title: 'Introducción' })
  const draft = (await catalog()).courses[0]
  const nodeId = draft.nodes.find((n: { kind: string }) => n.kind === 'LECCION').id
  const form = new FormData()
  form.set('nodeId', nodeId)
  form.set('version', String(draft.version))
  const pdf = '%PDF-1.4\n%%EOF'
  form.set('file', new Blob([pdf], { type: 'application/pdf' }), 'material.pdf')
  const upload = await fetch(url + '/materials', { headers, method: 'POST', body: form })
  assert.equal(upload.status, 200, (await upload.text()).slice(0, 200))
  await write(publish)
  await write({ action: 'status', status: 'BORRADOR' })
  let personal
  const db = usePrisma()
  const examRequest = async (path: string, body: object, expected = 200) => {
    const r = await fetch(url + '/' + path, {
      headers: { ...headers, 'content-type': 'application/json' }, method: 'POST',
      body: JSON.stringify({ courseId: draft.id, ...body }),
    })
    const result = await r.json()
    assert.equal(r.status, expected, result.message)
    return result
  }
  try {
    const question = { action: 'question', category: 'Prueba', correct: 0 }
    const q1 = await examRequest('exams', { ...question, prompt: 'Objetiva', options: ['Verdadero', 'Falso'] })
    const q2 = await examRequest('exams', { ...question, prompt: 'Desarrollo', options: [] })
    const config = { action: 'save', nodeId: parentId, title: 'Control', minutes: 10, minimum: 90, tries: 1,
      items: [{ questionId: q1.questionId, weight: 3 }, { questionId: q2.questionId, weight: 1 }] }
    await examRequest('exams', config)
    const list = () => fetch(url + '/exams?courseId=' + draft.id, { headers }).then(r => r.json())
    const id = (await list()).exams[0].id
    await examRequest('exams', { action: 'toggle', id })
  await write(publish)
  assert.equal((await mine()).length, 1)
  assert.ok((await catalog()).courses[0].enrollments.every((e: { automatic: boolean }) => e.automatic))
  await write({ ...assign, employees: [employeeId, randomUUID()] }, 400)
  await write(assign)
  await write(assign)
  personal = await mine()
  assert.equal(personal.length, 1)
    const tracking = () => fetch(url + '/progress?courseId=' + draft.id, { headers }).then(r => r.json())
    assert.equal((await tracking()).enrollments[0].employee.lessonProgress.length, 0)
    await examRequest('progress', { action: 'open', nodeId: parentId }, 404)
    await examRequest('progress', { action: 'complete', nodeId }, 400)
    await examRequest('progress', { action: 'open', nodeId })
    const where = { nodeId_employeeId: { nodeId, employeeId } }
    await db.lessonProgress.update({ where, data: { lastAt: new Date(Date.now() - 60000) } })
    assert.equal((await examRequest('progress', { action: 'activity', nodeId })).activeMs, 0)
    await db.lessonProgress.update({ where, data: { lastAt: new Date(Date.now() - 5000) } })
    const completed = await examRequest('progress', { action: 'complete', nodeId })
    assert.ok(completed.activeMs >= 5000 && completed.activeMs < 30000)
    assert.equal((await examRequest('progress', { action: 'open', nodeId })).visits, 2)
    assert.equal((await examRequest('progress', { action: 'complete', nodeId })).completedAt, completed.completedAt)
    const mineLesson = (await mine())[0].course.nodes.find((n: { id: string }) => n.id === nodeId)
    assert.equal(mineLesson.progress[0].completedAt, completed.completedAt)
    await examRequest('exams', { action: 'toggle', id })
    assert.equal((await mine())[0].course.exams.length, 0)
    await examRequest('exams', { action: 'toggle', id })
    assert.equal((await mine())[0].course.exams[0].id, id)
    const start = { action: 'start', examId: id }
    const first = await examRequest('attempts', start)
    assert.ok(!('correct' in first.questions[0]))
    await examRequest('progress', { action: 'open', attemptId: first.attemptId })
    assert.equal((await examRequest('attempts', start)).attemptId, first.attemptId)
    const submit = { action: 'submit', examId: id, attemptId: first.attemptId, answers: ['0', 'Texto'] }
    assert.equal((await examRequest('attempts', submit)).score, null)
    assert.equal((await catalog()).courses[0].exams[0].stats.pending, 1)
    await examRequest('attempts', submit, 409)
    await examRequest('exams', { action: 'grade', id, attemptId: first.attemptId, marks: [0, 40] })
    assert.equal((await list()).exams[0].attempts[0].score, 85)
    const enrollments = (await tracking()).enrollments
    assert.equal(enrollments.length, 2)
    const report = enrollments.find((e: { employeeId: string }) => e.employeeId === employeeId).employee
    assert.equal(enrollments.find((e: { employeeId: string }) => e.employeeId !== employeeId).employee.lessonProgress.length, 0)
    assert.equal(report.lessonProgress[0].completedAt, completed.completedAt)
    assert.equal(report.examAttempts[0].score, 85)
    await write({ action: 'status', status: 'ARCHIVADO' })
    assert.equal((await mine()).length, 0)
    await write(publish)
    assert.equal((await mine())[0].course.exams[0].attempts[0].score, 85)
    assert.equal((await tracking()).enrollments.length, 2)
    await write({ action: 'status', status: 'BORRADOR' })
    await write(publish)
    assert.ok(report.examAttempts[0].gradedAt)
    assert.ok(!('answers' in report.examAttempts[0]))
    await examRequest('attempts', start, 400)
    await examRequest('exams', { action: 'retake', id, attemptId: first.attemptId })
    const second = await examRequest('attempts', start)
    assert.notEqual(second.attemptId, first.attemptId)
    const stats = (await catalog()).courses[0].exams[0].stats
    assert.equal(stats.attempts, 2)
    assert.equal(stats.delivered, 1)
    assert.equal(stats.untouched, 1)
    assert.equal(stats.pending, 0)
    await db.examAttempt.update({ where: { id: second.attemptId }, data: { expiresAt: new Date(0) } })
    await examRequest('attempts', { ...submit, attemptId: second.attemptId }, 409)
  }
  finally {
    await db.examAttempt.deleteMany({ where: { exam: { courseId: draft.id } } })
    await db.academicExam.deleteMany({ where: { courseId: draft.id } })
    await db.academicQuestion.deleteMany({ where: { companyId } })
  }
  const file = personal[0].course.nodes.find((n: { id: string }) => n.id === nodeId).materials[0]
  assert.ok(!('path' in file))
  assert.equal(await fetch(url + '/materials/' + file.id, { headers }).then(r => r.text()), pdf)
  await write({ action: 'removeNode', nodeId }, 409)
  await write({ action: 'status', status: 'ARCHIVADO' })
  await examRequest('progress', { action: 'open', nodeId }, 403)
  assert.equal((await mine()).length, 0)
  await write({ action: 'status', status: 'BORRADOR' })
  const beforeEdit = (await catalog()).courses[0].enrollments
  assert.equal(beforeEdit.length, 2)
  await write({ action: 'edit', ...courseFields, areaIds: [areaIds[0]] })
  assert.deepEqual((await catalog()).courses[0].enrollments, beforeEdit)
  await write({ action: 'edit', ...courseFields, areaIds: [areaIds[1]] })
  await write(publish)
  await write(assign, 400)
  assert.equal((await mine()).length, 0)
  await write({ action: 'status', status: 'BORRADOR' })
  await write({ action: 'edit', ...courseFields, areaIds: [] })
  assert.equal((await catalog()).courses[0].enrollments.length, 0)
  await write({ action: 'unassign', employees: [employeeId] })
  await write({ action: 'removeFile', nodeId, fileId: file.id })
  await write({ action: 'delete' })
  assert.equal((await catalog()).courses.length, 0)
  for (const parts of [['capacitaciones', draft.id], ['capacitaciones'], []]) {
    await removeEmptyTestDirectory('company', companyId, ...parts)
  }
}

test('distingue una salida pendiente de un refrigerio sin registrar', () => {
  const marks = { arrival: '14:03', breakStart: '', breakEnd: '', departure: '' }
  assert.equal(clockNames(marks), 'salida')
  assert.equal(clockNames({ ...marks, departure: '19:00' }), '')
  assert.equal(clockNames({ ...marks, departure: '19:00', breakStart: '16:00' }), 'fin refrigerio')
})

test('el cierre espera al fin del periodo y al último turno nocturno', () => {
  const report = { rows: [], issues: [], unfinished: 1, lastFinish: '2026-12-21 06:00', fingerprint: '' }
  const before = closingConditions(report, '2026-12-20', '2026-12-20 23:59')
  assert.equal(before.ended, false)
  assert.equal(before.earliest, '2026-12-21 06:00')
  assert.equal(closingConditions(report, '2026-12-20', '2026-12-21 00:00').ready, false)
  assert.equal(closingConditions({ ...report, unfinished: 0 }, '2026-12-20', '2026-12-21 06:01').ready, false)
})

test('calcula semanas, quincenas y meses de tareo', () => {
  assert.deepEqual(periodDates('2026-12-13', 'Semanal'), { start: '2026-12-07', end: '2026-12-13' })
  assert.deepEqual(periodDates('2024-02-29', 'Quincenal'), { start: '2024-02-16', end: '2024-02-29' })
  assert.deepEqual(periodDates('2026-12-01', 'Quincenal'), { start: '2026-12-01', end: '2026-12-15' })
  assert.deepEqual(periodDates('2026-12-31', 'Mensual'), { start: '2026-12-01', end: '2026-12-31' })
})

test('procesa la plantilla de Excel y calcula las jornadas nocturnas', async () => {
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(await attendanceTemplate())
  const sheet = book.worksheets[0]!
  sheet.addRow([1234567, new Date('2026-12-16'), 22 / 24, '02:00', '02:30', 6 / 24])
  sheet.addRow(['01234567', '17/12/2026', '8:00', '', '', '17:00'])
  const [first, second] = await readAttendance(await book.xlsx.writeBuffer())
  assert.equal(first?.dni, '01234567')
  assert.equal(first?.date, '2026-12-16')
  assert.equal(second?.date, '2026-12-17')
  assert.equal(second?.arrival, '08:00')
  const night = { id: 'n', name: 'Noche', start: '22:00', end: '06:00', breakMinutes: 30 }
  const summary = measure(first!, night, 1800)
  assert.equal(summary.error, '')
  assert.equal(summary.worked, 450)
  assert.equal(summary.extra, 0)
  assert.equal(measure(first!, night, 1600).error, 'Marcación futura')
  assert.equal(measure({ arrival: '', departure: '', breakStart: '', breakEnd: '' }, night, 1500).absent, false)
})

const fields = {
  dni: '01234567', address: 'Domicilio ficticio', birthDate: '1995-01-01', startDate: '2026-12-16',
  contractType: 'Plazo fijo', endDate: '2027-06-30', monthlySalary: '2134.55',
}

test('consulta simulada de DNIPerú y resolución del ubigeo', async () => {
  const responses: Record<string, object> = {
    cc_get_tokens: { cc_token: 'test', cc_sig: 'test' },
    buscar_nombres: { message: 'Nombres: Ana\nApellido Paterno: Prueba\nApellido Materno: Ejemplo' },
    buscar_fecha: { fechaNacimiento: '1/2/1995' },
    buscar_ubigeo: { ubigeo: '150101' },
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, '$fetch')
  Object.defineProperty(globalThis, '$fetch', { configurable: true, value: {
    raw: async (_url: string, options: { body?: FormData }) => ({
      headers: new Headers(), status: 200, _data: { success: true, data: responses[String(options.body?.get('action'))] },
    }),
  } })
  try {
    const person = await new DniperuService().get(fields.dni)
    assert.equal(person?.nombres, 'Ana')
    assert.equal(normalizeDniDate(person?.fechaNacimiento), '1995-02-01')
    assert.equal(normalizeDniDate('31/02/1995'), '')
    assert.equal(buscarUbigeoInei(person!.ubigeo!)?.distrito, 'Lima')
  }
  finally {
    if (original) Object.defineProperty(globalThis, '$fetch', original)
    else Reflect.deleteProperty(globalThis, '$fetch')
  }
})

test('valida DNI, plazo y remuneración', () => {
  assert.deepEqual(parseHire(fields), fields)
  for (const bad of [{ dni: '1' }, { birthDate: '1995-02-29' }, { endDate: '2020-01-01' }, { endDate: '' }, { monthlySalary: '1.123' }, { monthlySalary: 0 }]) {
    assert.equal(parseHire({ ...fields, ...bad }), null)
  }
})

test('contrata con cuenta nueva y existente sin duplicar plazas ni alterar credenciales', async () => {
  const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
  for (const url of [base, process.env.DATABASE_URL!]) assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
  const db = usePrisma()
  const companyId = randomUUID()
  const username = 'hire_' + randomUUID()
  const email = username + '@example.test'
  const newEmail = randomUUID() + '@example.test'
  const password = randomUUID()
  const post = (path: string, body: unknown, token = '', method = 'POST') => fetch(base + path, {
    method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  try {
    const registration = await post('/api/core/auth/register', { username, email, password, name: 'Prueba temporal' }).then(r => r.json())
    assert.ok(registration.success)
    const account = await db.user.findUniqueOrThrow({ where: { username } })
    const login = await post('/api/core/auth/login', { username, password }).then(r => r.json())
    const token = login.token
    assert.ok(token)
    const branch = await db.branch.create({ data: {
      name: 'Prueba', code: 'TEST', company: { create: { id: companyId, legalName: 'Prueba temporal', ruc: '20' + randomInt(100000000, 999999999) } },
    } })
    await db.branchArea.createMany({ data: ['Prueba', 'Soporte'].map(name => ({ branchId: branch.id, name })) })
    const opening = await db.opening.create({ data: {
      title: 'Prueba de contratación', area: 'Prueba', vacancies: 2, requirements: 'Ejemplo',
      branchId: branch.id, creatorId: account.id, status: 'CERRADA', closedAt: new Date(),
    } })
    const create = (address: string) => db.application.create({ data: {
      candidate: { create: { companyId, email: address } }, opening: { connect: { id: opening.id } },
      fullName: 'Prueba temporal', phone: '999999999', resumePath: 'test', source: 'Test', status: 'SELECCIONADA',
    } })
    const a = await create(newEmail)
    const b = await create(email)
    const c = await create(randomUUID() + '@example.test')
    const resource = '/api/rrhh/seleccion/applications/' + companyId + '/'
    const path = resource + a.id
    const board = base + '/api/rrhh/seleccion/hiring/' + companyId
    const get = (url: string) => fetch(url, { headers: { authorization: 'Bearer ' + token } }).then(r => r.json())
    assert.equal((await fetch(board)).status, 401)
    assert.deepEqual(await get(base + '/api/rrhh/seleccion/hiring/' + randomUUID()), [])
    await db.application.update({ where: { id: a.id }, data: { status: 'RECIBIDA' } })
    assert.equal((await get(board)).length, 2)
    assert.equal((await post(path, { from: 'RECIBIDA', status: 'SELECCIONADA' }, token, 'PATCH')).status, 200)
    assert.equal((await get(board + '/count')).count, 3)
    const pending = await get(board)
    assert.equal(pending.length, 3)
    assert.ok(pending.find((item: { id: string }) => item.id === a.id).selectedAt)
    const input = { ...fields, fullName: 'Ana Prueba Ejemplo', dniUbigeo: '150101', branchId: branch.id, position: opening.title, area: opening.area, confirmed: true, accountId: null }
    assert.equal((await post(path + '/lookup-dni', { dni: '123' }, token)).status, 400)
    assert.equal((await post(path + '/lookup-dni', { dni: fields.dni })).status, 401)
    assert.equal((await post(path + '/hire', { ...input, dniUbigeo: '999999' }, token)).status, 400)
    assert.equal((await post(path + '/hire', input)).status, 401)
    assert.equal((await post(path.replace(companyId, randomUUID()) + '/hire', input, token)).status, 409)
    assert.equal((await post(path, { from: 'SELECCIONADA', status: 'CONTRATADA' }, token, 'PATCH')).status, 400)
    const hires = await Promise.all([post(path + '/hire', input, token), post(path + '/hire', input, token)])
    assert.deepEqual(hires.map(r => r.status).sort(), [200, 409])
    const receipt = await hires.find(r => r.ok)!.json()
    assert.ok(receipt.activation)
    const activation = { token: receipt.activation, password: randomUUID() }
    assert.equal((await post('/api/core/auth/activate', activation)).status, 200)
    assert.equal((await post('/api/core/auth/activate', activation)).status, 410)
    const employeeLogin = await post('/api/core/auth/login', { username: newEmail, password: activation.password }).then(r => r.json())
    assert.ok(employeeLogin.success)
    const contract = await db.employmentContract.findUniqueOrThrow({ where: { applicationId: a.id }, include: { employee: true } })
    assert.equal(contract.employee.dni, fields.dni)
    assert.equal(contract.employee.dniUbigeo, input.dniUbigeo)
    assert.equal(contract.employee.fullName, input.fullName)
    assert.equal((await db.application.findUniqueOrThrow({ where: { id: a.id } })).fullName, a.fullName)
    assert.equal(contract.monthlySalary.toString(), fields.monthlySalary)
    assert.equal(contract.employee.id, receipt.employeeId)
    const planning = '/api/rrhh/planillas/schedules/' + companyId
    const load = (): Promise<Planner> => get(base + planning)
    const write = async (body: object, status = 200) => {
      const response = await post(planning, body, token)
      assert.equal(response.status, status, (await response.text()).slice(0, 220))
    }
    assert.equal((await fetch(base + planning)).status, 401)
    const shift = { action: 'shift', name: 'Mañana', start: '05:00', end: '13:00', breakMinutes: 30 }
    await write({ ...shift, breakMinutes: 480 }, 400)
    await write(shift)
    await write({ ...shift, name: 'Noche', start: '22:00', end: '06:00' })
    const initial = await load()
    assert.equal(initial.workers.length, 1)
    assert.equal(initial.workers[0]?.id, contract.id)
    assert.equal('monthlySalary' in initial.workers[0]!, false)
    const morning = initial.shifts.find(s => s.name === 'Mañana')!.id
    const night = initial.shifts.find(s => s.name === 'Noche')!.id
    const template = { action: 'schedule', name: 'Rotativo', days: [morning, morning, morning, morning, morning, '', '', night, night, night, night, night, '', ''] }
    await write({ ...template, days: [morning, '', '', '', '', '', night] }, 409)
    await write(template)
    const scheduleId = (await load()).schedules[0]!.id
    await write({ action: 'default', date: fields.startDate, scheduleId, branchId: branch.id, area: contract.area })
    assert.equal((await post(path, { from: 'CONTRATADA', status: 'RECIBIDA' }, token, 'PATCH')).status, 400)
    const link = resource + b.id + '/hire'
    const lookup = await fetch(base + link, { headers: { authorization: 'Bearer ' + token } }).then(r => r.json())
    assert.equal(lookup.account.id, account.id)
    assert.equal((await post(link, input, token)).status, 409)
    assert.equal((await post(link, { ...input, accountId: account.id }, token)).status, 409)
    assert.equal((await db.opening.findUniqueOrThrow({ where: { id: opening.id } })).filled, 1)
    await db.opening.update({ where: { id: opening.id }, data: { status: 'PUBLICADA', closedAt: null, publishedAt: new Date() } })
    const existing = await post(link, { ...input, dni: '12345678', accountId: account.id, contractType: 'Indefinido', endDate: '' }, token).then(r => r.json())
    assert.equal(existing.activation, null)
    assert.equal(existing.completed, true)
    await checkTraining(base, companyId, token, existing.employeeId)
    const performance = '/api/rrhh/desempeno/' + companyId
    const evaluate = async (body: object, expected = 200, auth = token) => {
      const res = await post(performance, body, auth)
      const json = await res.json()
      assert.equal(res.status, expected, json.message)
      return json
    }
    const reviews = () => fetch(base + performance, { headers: { authorization: 'Bearer ' + token } }).then(r => r.json())
    const today = (await reviews()).today
    const cycle = { action: 'period', title: 'Periodo de prueba', start: today, end: today }
    const periodId = (await evaluate(cycle)).id
    const form = { action: 'form', title: 'Formulario de prueba', questions: [
      { competency: 'Servicio', prompt: 'Calidad', weight: 3 },
      { competency: 'Servicio', prompt: 'Rapidez', weight: 1 },
    ] }
    const formId = (await evaluate(form)).id
    const assignment = { action: 'assign', periodId, formId, employees: [receipt.employeeId], selfWeight: 20 }
    await evaluate({ ...assignment, supervisorId: receipt.employeeId }, 400)
    await evaluate({ ...assignment, supervisorId: existing.employeeId })
    await evaluate(assignment, 409)
    await evaluate({ ...form, id: formId }, 409)
    const id = (await reviews()).reviews[0].id
    await evaluate({ action: 'answer', id, scores: [6, 1] }, 400)
    await evaluate({ action: 'answer', id, scores: [4, 2] })
    await evaluate({ action: 'answer', id, scores: [3, 2] }, 409)
    assert.equal((await reviews()).reviews[0].result, null)
    await evaluate({ action: 'remove', id }, 400)
    await evaluate({ action: 'answer', id, scores: [5, 5] }, 200, employeeLogin.token)
    const scored = (await reviews()).reviews[0]
    assert.equal(scored.result.score, 76)
    assert.equal(scored.result.competencies[0].score, 76)
    await evaluate({ action: 'follow', id, version: scored.version, plan: 'Mejorar tiempos', deadline: today, decision: 'Validado', continuity: 'CONTINUA' })
    assert.ok((await reviews()).reviews[0].reviewedAt)
    const upwardPeriod = await evaluate({ ...cycle, title: 'Jefatura' })
    await evaluate({ ...assignment, periodId: upwardPeriod.id, employees: [existing.employeeId], mode: 'upward' })
    const upwardReview = (await reviews()).reviews.find((r: { periodId: string }) => r.periodId === upwardPeriod.id)
    assert.equal(upwardReview.upward[0].employeeId, receipt.employeeId)
    await evaluate({ action: 'answer', id: upwardReview.id, scores: [4, 5] }, 403)
    await evaluate({ action: 'answer', id: upwardReview.id, scores: [4, 5] }, 200, employeeLogin.token)
    await evaluate({ action: 'answer', id: upwardReview.id, scores: [4, 5] }, 409, employeeLogin.token)
    const complete = (await reviews()).reviews.find((r: { id: string }) => r.id === upwardReview.id)
    assert.equal(complete.result.score, 85)
    await evaluate({ action: 'follow', id: complete.id, version: complete.version, continuity: 'NO_CONTINUA' })
    assert.equal((await reviews()).reviews.find((r: { id: string }) => r.id === complete.id).continuity, 'NO_CONTINUA')
    const nextPeriod = await evaluate({ ...cycle, title: 'Segundo periodo' })
    await evaluate({ ...assignment, periodId: nextPeriod.id })
    const repeated = (await reviews()).reviews.find((r: { periodId: string }) => r.periodId === nextPeriod.id)
    assert.equal(repeated.supervisorId, existing.employeeId)
    await evaluate({ action: 'remove', id: repeated.id })
    const after = await load()
    const newcomer = after.workers.find(w => w.id !== contract.id)!
    const at = calendarFor(after, newcomer)
    assert.equal(at('2026-12-15'), null)
    assert.equal(at('2026-12-16')?.inherited, true)
    assert.equal(at('2026-12-16')?.shift?.id, morning)
    assert.equal(at('2026-12-19')?.missing, false)
    assert.equal(at('2026-12-21')?.shift?.id, night)
    const assign = { action: 'assign', date: fields.startDate, ids: after.workers.map(w => w.id), scheduleId }
    await write({ ...assign, date: '2027-07-01' }, 400)
    await write({ ...assign, ids: [randomUUID()] }, 400)
    await write(assign)
    const override = { action: 'exception', date: '2026-12-16', ids: [contract.id], shiftId: night }
    await write(override, 409)
    await write({ ...override, shiftId: null })
    const changed = await load()
    assert.ok(changed.workers.every(w => w.assignments.length === 1))
    const assigned = calendarFor(changed, changed.workers.find(w => w.id === contract.id)!)
    assert.equal(assigned(fields.startDate)?.exception, true)
    assert.equal(assigned(fields.startDate)?.shift, undefined)
    assert.equal(assigned('2027-07-01'), null)
    await write({ ...override, shiftId: 'reset' })
    await write({ action: 'removeShift', id: morning }, 409)
    await write({ ...shift, id: morning, end: '14:00' }, 409)
    await write({ ...template, id: scheduleId }, 409)
    await write({ action: 'removeSchedule', id: scheduleId }, 409)
    const holiday = { action: 'dayOff', kind: 'FERIADO', date: '2026-12-17', name: 'Prueba de calendario' }
    await write({ ...holiday, date: '2026-02-30' }, 400)
    await write(holiday)
    await write(holiday, 409)
    const calendar = await load()
    const dayId = calendar.daysOff[0]!.id
    for (const worker of calendar.workers) {
      const off = calendarFor(calendar, worker)(holiday.date)
      assert.equal(off?.dayOff?.kind, 'FERIADO')
      assert.equal(off?.shift, undefined)
      assert.equal(off?.missing, false)
    }
    const otherCalendar = await get(base + planning.replace(companyId, randomUUID()))
    assert.deepEqual(otherCalendar.daysOff, [])
    await write({ ...holiday, id: randomUUID() }, 404)
    await write({ ...holiday, id: dayId, kind: 'NO_LABORABLE' })
    await write({ ...override, date: holiday.date, shiftId: morning })
    const special = await load()
    const shiftOnDayOff = calendarFor(special, special.workers.find(w => w.id === contract.id)!)(holiday.date)
    assert.equal(shiftOnDayOff?.shift?.id, morning)
    assert.equal(shiftOnDayOff?.dayOff?.kind, 'NO_LABORABLE')
    await write({ ...override, date: holiday.date, shiftId: 'reset' })
    await write(override)
    const removeHoliday = { action: 'removeDayOff', id: dayId }
    await write(removeHoliday, 409)
    await write({ ...override, shiftId: 'reset' })
    await write(removeHoliday)
    const restored = await load()
    assert.equal(restored.daysOff.length, 0)
    assert.equal(calendarFor(restored, restored.workers[0]!)(holiday.date)?.shift?.id, morning)
    const attendance = '/api/rrhh/planillas/attendance/' + companyId
    const dayUrl = base + attendance + '?date=' + fields.startDate
    const dayRow = async () => (await get(dayUrl)).find((r: { id: string }) => r.id === contract.id)
    assert.equal((await fetch(dayUrl)).status, 401)
    assert.equal((await dayRow()).status, 'Falta')
    const marks = { line: 2, dni: fields.dni, date: fields.startDate, arrival: '05:15', breakStart: '09:00', breakEnd: '09:30', departure: '14:00' }
    const batch = { action: 'import', rows: [marks] }
    const preview = await post(attendance, { action: 'preview', rows: [marks, marks] }, token).then(r => r.json())
    assert.equal(preview[0].error, '')
    assert.match(preview[1].error, /repetida/)
    assert.equal((await post(attendance, { ...batch, rows: [marks, { ...marks, dni: '00000000' }] }, token)).status, 400)
    assert.equal((await dayRow()).version, 0)
    assert.equal((await post(attendance, batch, token)).status, 200)
    assert.equal((await post(attendance, batch, token)).status, 400)
    const recorded = await dayRow()
    assert.equal(recorded.metrics.late, 15)
    assert.equal(recorded.metrics.extra, 45)
    const request = (values: Record<string, string>) => {
      const body = new FormData()
      for (const [k, v] of Object.entries(values)) body.set(k, v)
      return fetch(base + attendance + '/requests', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body })
    }
    const overtimeRequest = { action: 'create', start: fields.startDate, contractId: contract.id, kind: 'EXTRA', reason: 'Prueba' }
    const extra = await request(overtimeRequest).then(r => r.json())
    assert.ok(extra.id)
    assert.equal((await request({ action: 'APROBADA', id: extra.id })).status, 200)
    const correction = { action: 'manual', version: 1, contractId: contract.id, rows: [{ ...marks, arrival: '05:00' }] }
    assert.equal((await post(attendance, correction, token)).status, 400)
    assert.equal((await post(attendance, { ...correction, reason: 'Corrección' }, token)).status, 200)
    const updatedDay = await dayRow()
    assert.equal(updatedDay.history[1].arrival, '05:15')
    assert.equal(updatedDay.history[0].source, 'Manual')
    assert.equal(updatedDay.records[0].outdated, true)
    const week = await get(base + attendance + '/week')
    assert.equal(week.latest, fields.startDate)
    assert.equal(week.start, '2026-12-14')
    const weekRows = week.rows.filter((r: { id: string }) => r.id === contract.id)
    assert.equal(weekRows.length, 5)
    assert.equal(weekRows[0].history.length, 2)
    assert.equal(weekRows[0].shift.start, '05:00')
    assert.equal(weekRows[1].history.length, 0)
    assert.equal(weekRows[1].records.length, 0)
    const previousWeek = await get(base + attendance + '/week?date=2026-12-08')
    assert.equal(previousWeek.rows.length, 0)
    const absence = await request({ ...overtimeRequest, contractId: newcomer.id, kind: 'MEDICO', end: fields.startDate }).then(r => r.json())
    assert.equal((await request({ action: 'APROBADA', id: absence.id })).status, 200)
    assert.equal((await get(dayUrl)).find((r: { id: string }) => r.id === newcomer.id).status, 'Descanso médico')
    const prior = '2026-12-13'
    await db.employmentContract.update({ where: { id: contract.id }, data: { startDate: new Date('2026-12-12') } })
    await write({ ...override, date: '2026-12-12', shiftId: null })
    const sunday = { ...override, date: prior, shiftId: morning }
    await write(sunday)
    const tareo = '/api/rrhh/planillas/tareo/' + companyId
    const loadTimesheet = () => get(base + tareo)
    const open = { action: 'ABRIR', date: prior, frequency: 'Semanal' }
    assert.equal((await post(tareo, open)).status, 401)
    const accidental = await post(tareo, { ...open, date: '2026-12-21' }, token).then(r => r.json())
    const edit = { ...open, action: 'EDITAR', id: accidental.id, version: 1, date: '2026-12-16' }
    assert.equal((await post(tareo, edit, token)).status, 200)
    const corrected = await loadTimesheet()
    assert.equal(corrected.periods[0].start, '2026-12-14')
    assert.equal(corrected.events[0].action, 'EDITAR')
    assert.equal(corrected.report.rows.length, 2)
    assert.equal((await post(tareo, { ...edit, action: 'ELIMINAR' }, token)).status, 409)
    assert.equal((await post(tareo, open, token)).status, 200)
    assert.equal((await post(tareo, { ...edit, version: 2, date: prior }, token)).status, 409)
    assert.equal((await post(tareo, { ...edit, version: 2, action: 'ELIMINAR' }, token)).status, 200)
    assert.equal((await dayRow()).history.length, 2)
    assert.equal((await post(tareo, { ...open, frequency: 'Mensual' }, token)).status, 409)
    const act = async (action: string, expected = 200, reason = '') => {
      const info = await loadTimesheet()
      const response = await post(tareo, { action, reason, id: info.selected, version: info.periods[0].version,
        fingerprint: info.report.fingerprint, key: info.report.issues[0]?.key }, token)
      assert.equal(response.status, expected, (await response.text()).slice(0, 200))
    }
    assert.equal((await loadTimesheet()).report.rows[0].absent, 1)
    assert.equal((await loadTimesheet()).conditions.pending, 1)
    assert.equal((await loadTimesheet()).conditions.ready, false)
    await act('VALIDAR', 409)
    await act('REVISAR', 200, 'Falta confirmada')
    assert.equal((await loadTimesheet()).conditions.ready, true)
    await act('VALIDAR')
    const imported = { ...batch, rows: [{ ...marks, date: prior }] }
    assert.equal((await post(attendance, imported, token)).status, 200)
    assert.equal((await loadTimesheet()).changed, true)
    await act('APROBAR', 409)
    const overtime = await request({ ...overtimeRequest, start: prior }).then(r => r.json())
    await act('VALIDAR', 409)
    assert.equal((await request({ action: 'APROBADA', id: overtime.id })).status, 200)
    await act('VALIDAR')
    await act('APROBAR')
    await act('CERRAR')
    const frozen = await loadTimesheet()
    assert.equal((await post(tareo, { action: 'ELIMINAR', id: frozen.selected, version: frozen.periods[0].version }, token)).status, 409)
    const total = frozen.report.rows[0]
    assert.equal(total.days, 1)
    assert.equal(total.ordinary, 450)
    assert.equal(total.extra, 45)
    assert.equal(total.lateMinutes, 15)
    const file = new ExcelJS.Workbook()
    await file.xlsx.load(await exportTareo([total], [], prior, 'CERRADO', 'Prueba'))
    assert.equal(file.worksheets[0]!.getCell('A3').value, total.name)
    assert.equal(file.worksheets[0]!.getCell('H3').numFmt, '[h]:mm')
    assert.deepEqual(file.worksheets[0]!.getCell('H3').value, new Date('1899-12-30T00:45:00Z'))
    await write({ ...sunday, shiftId: null }, 409)
    await write({ ...holiday, date: prior }, 409)
    assert.equal((await post(attendance, imported, token)).status, 409)
    const fix = { ...correction, rows: [{ ...marks, date: prior, departure: '13:00' }], reason: 'Corrección' }
    assert.equal((await post(attendance, fix, token)).status, 409)
    assert.equal((await request({ ...overtimeRequest, start: prior })).status, 409)
    await act('REABRIR', 400)
    const payPath = '/api/rrhh/planillas/payroll/' + companyId
    const salaries = payPath + '/salaries'
    const periods = payPath + '/periods'
    const payData = async () => (await get(base + periods)).selected
    assert.equal((await fetch(base + salaries)).status, 401)
    assert.equal((await get(base + salaries)).length, 2)
    const payAction = async (state: string, action: string, extra: Record<string, unknown> = {}, expected = 200) => {
      const p = await payData()
      assert.equal(p.status, state)
      const res = await post(periods, { id: p.id, status: p.status, version: p.version, fingerprint: p.fingerprint, action, ...extra }, token)
      assert.equal(res.status, expected, (await res.text()).slice(0, 200))
    }
    assert.equal((await payData()).rows[0].salaries[0].amount, fields.monthlySalary)
    assert.equal((await payData()).rows[0].extra, 45)
    const amounts = { base: '100.10', bonus: '5', commission: '20', overtime: '10.15', absence: '0', delay: '2', other: '3.05' }
    const entry = { contract: contract.id, amounts }
    await payAction('ABIERTO', 'review', {}, 409)
    await payAction('ABIERTO', 'save', { ...entry, amounts: { ...amounts, delay: '-1' } }, 400)
    await payAction('ABIERTO', 'save', { ...entry, amounts: { ...amounts, other: '500' } }, 400)
    await payAction('ABIERTO', 'save', entry)
    const change = { id: contract.id, date: prior, version: 0, amount: '2600.55', reason: 'Prueba de vigencia' }
    assert.equal((await post(salaries, { ...change, date: '2026-12-11' }, token)).status, 400)
    assert.equal((await post(salaries, change, token)).status, 200)
    assert.equal((await post(salaries, change, token)).status, 409)
    const modified = await payData()
    assert.equal(modified.changed, true)
    assert.deepEqual(modified.rows[0].salaries, [
      { from: '2026-12-12', until: '2026-12-12', amount: fields.monthlySalary },
      { from: prior, until: prior, amount: change.amount },
    ])
    assert.equal(modified.rows[0].confirmed, false)
    assert.equal(modified.rows[0].amounts.base, 10010)
    for (const row of modified.rows) await payAction('ABIERTO', 'save', { contract: row.id, amounts })
    const summary = await get(base + periods + '?summary=1')
    assert.equal(summary.periods[0].net, 13020 * modified.rows.length)
    await payAction('ABIERTO', 'review')
    await payAction('REVISADO', 'save', entry, 409)
    const reviewed = await payData()
    await payAction('REVISADO', 'close')
    await act('REABRIR', 409, 'Tareo protegido')
    const increase = { ...change, amount: '2700', version: 1 }
    assert.equal((await post(salaries, increase, token)).status, 409)
    assert.equal((await post(salaries, { ...increase, date: fields.startDate }, token)).status, 200)
    assert.deepEqual((await payData()).rows, reviewed.rows)
    await payAction('CERRADO', 'reopen', {}, 400)
    await payAction('CERRADO', 'reopen', { reason: 'Revisión autorizada' })
    const labor = base + '/api/rrhh/personal/labor/' + companyId
    const laborGet = (query: string, auth = employeeLogin.token) => fetch(labor + '?' + query, { headers: { authorization: 'Bearer ' + auth } })
    assert.equal((await laborGet('view=gestion')).status, 403)
    const other = await db.employmentContract.findFirstOrThrow({ where: { employeeId: existing.employeeId } })
    assert.equal((await laborGet('contract=' + other.id)).status, 404)
    const oldRole = account.roleId
    await db.user.update({ where: { id: account.id }, data: { role: { connect: { name: 'admin' } } } })
    const laborPost = async (action: string, fields: Record<string, string>, auth: string, pdf = false, expected = 204) => {
      const body = new FormData()
      for (const [key, value] of Object.entries({ action, contract: contract.id, ...fields })) body.set(key, value)
      if (pdf) body.set('file', new Blob(['%PDF-1.4\n%%EOF'], { type: 'application/pdf' }), 'prueba.pdf')
      const response = await fetch(labor, { method: 'POST', headers: { authorization: 'Bearer ' + auth }, body })
      assert.equal(response.status, expected, (await response.text()).slice(0, 250))
    }
    try {
      const wellness = base + '/api/rrhh/bienestar/' + companyId
      const activity = async () => (await get(wellness)).activities[0]
      const changeActivity = async (action: string, fields: Record<string, string>, expected = 200) => {
        const body = new FormData()
        for (const [key, value] of Object.entries({ action, date: today, title: 'Prueba', ...fields })) body.set(key, value)
        if (action === 'evidence') body.set('file', new Blob(['%PDF-1.4\n%%EOF']), 'prueba.pdf')
        const response = await fetch(wellness, { method: 'POST', headers: { authorization: 'Bearer ' + token }, body })
        assert.equal(response.status, expected, (await response.text()).slice(0, 180))
      }
      await changeActivity('activity', { amount: '150.80', status: 'Programada', location: 'Sede', employeeId: existing.employeeId })
      const initial = await activity()
      const target = { id: initial.id, version: '1' }
      const communications = base + '/api/rrhh/comunicaciones/' + companyId
      const publish = async (kind: string, start = '') => {
        const form = new FormData()
        const fields = {
          kind, title: 'Encuesta de prueba', content: 'Prueba', employees: receipt.employeeId, start,
          end: '2099-12-31T23:00', priority: 'Importante', anonymous: 'true', activity: initial.id,
          questions: JSON.stringify([{ type: 'scale', prompt: 'Satisfacción' }, { type: 'text', prompt: 'Comentario' }]),
        }
        for (const [key, value] of Object.entries(fields)) form.set(key, value)
        if (kind === 'notice' && !start) form.set('files', new Blob(['%PDF-1.4\n%%EOF']), 'prueba.pdf')
        const res = await fetch(communications, { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: form })
        const result = await res.json()
        assert.equal(res.status, 200, result.message)
        return result.id
      }
      const inbox = async (kind: string) => {
        const res = await fetch(communications + '?kind=' + kind, { headers: { authorization: 'Bearer ' + employeeLogin.token } })
        return (await res.json()).posts
      }
      const surveyId = await publish('survey')
      const surveyPath = '/api/rrhh/comunicaciones/' + companyId + '/' + surveyId
      const answer = { action: 'answer', answers: ['Satisfecho', 'Prueba'] }
      assert.equal((await post(surveyPath, answer, token)).status, 404)
      assert.equal((await post(surveyPath, answer, employeeLogin.token)).status, 200)
      assert.equal((await post(surveyPath, answer, employeeLogin.token)).status, 409)
      const report = (await get(communications + '?kind=survey&view=manage')).posts[0]
      assert.equal(report.recipients.length, 0)
      assert.equal(report.responses[0].employeeId, null)
      assert.equal(report.done, 1)
      assert.equal((await inbox('survey'))[0].responses.length, 0)
      await publish('notice', '2099-01-01T12:00')
      assert.equal((await inbox('notice')).length, 0)
      const noticeId = await publish('notice')
      const fileId = (await inbox('notice'))[0].files[0].id
      const fileResult = await fetch(communications + '/' + noticeId + '?file=' + fileId, { headers: { authorization: 'Bearer ' + employeeLogin.token } })
      assert.equal(await fileResult.text(), '%PDF-1.4\n%%EOF')
      assert.equal((await post('/api/rrhh/comunicaciones/' + companyId + '/' + noticeId, { action: 'read' }, employeeLogin.token)).status, 200)
      assert.equal((await inbox('notice'))[0].done, 1)
      await unlink(join(uploadsDirectory, 'company', companyId, 'comunicados', noticeId, fileId))
      await removeEmptyTestDirectory('company', companyId, 'comunicados', noticeId)
      await removeEmptyTestDirectory('company', companyId, 'comunicados')
      await changeActivity('expense', { ...target, amount: '30.90' })
      await changeActivity('expense', { ...target, amount: '30.90' }, 409)
      const charged = await activity()
      assert.equal(charged.balance, 11990)
      await changeActivity('expense', { ...target, entry: charged.entries[0].id, version: '2', amount: '50.80' })
      assert.equal((await activity()).balance, 10000)
      await changeActivity('evidence', { ...target, version: '3' })
      const attachment = (await activity()).entries.find((entry: { filename: string }) => entry.filename)
      const download = await fetch(wellness + '/' + attachment.id, { headers: { authorization: 'Bearer ' + token } })
      assert.equal(await download.text(), '%PDF-1.4\n%%EOF')
      await changeActivity('remove', { ...target, entry: attachment.id, version: '4' })
      await changeActivity('remove', { ...target, entry: charged.entries[0].id, version: '5' })
      assert.equal((await activity()).balance, 15080)
      await changeActivity('delete', { ...target, version: '6' })
      await removeEmptyTestDirectory('company', companyId, 'bienestar', initial.id)
      await removeEmptyTestDirectory('company', companyId, 'bienestar')
      const records = async () => {
        const response = await fetch(labor + '/records', { headers: { authorization: 'Bearer ' + token } })
        assert.equal(response.status, 200)
        return (await response.json()).find((row: { id: string }) => row.id === contract.id)
      }
      assert.equal((await fetch(labor + '/records', { headers: { authorization: 'Bearer ' + employeeLogin.token } })).status, 403)
      await laborPost('credit', { credit: '12' }, token)
      await laborPost('request', { start: '2027-01-10', end: '2027-01-12' }, employeeLogin.token)
      assert.equal((await records()).pending, 1)
      const snapshot = async () => (await laborGet('contract=' + contract.id + '&month=' + prior.slice(0, 7))).json()
      const requested = await snapshot()
      await laborPost('approve', { id: requested.detail.requests.find((r: { status: string }) => r.status === 'PENDIENTE').id }, token)
      assert.equal((await snapshot()).used, 3)
      await laborPost('contract', { title: 'Contrato temporal' }, token, true)
      const record = await records()
      assert.equal(record.pending, 0)
      assert.equal(record.balance, 9)
      assert.equal(record.unsigned, 1)
      const document = (await snapshot()).detail.documents[0]
      await laborPost('sign', { id: document.id, confirm: 'si' }, employeeLogin.token, true)
      assert.ok((await snapshot()).detail.documents[0].signedAt)
      await laborPost('payslip', { title: 'Prematura', period: frozen.selected }, token, true, 409)
      const board = () => get(labor + '/payslips?period=' + frozen.selected)
      assert.equal((await fetch(labor + '/payslips', { headers: { authorization: 'Bearer ' + employeeLogin.token } })).status, 403)
      assert.deepEqual((await board()).rows, [])
      await payAction('ABIERTO', 'review')
      await payAction('REVISADO', 'close')
      const slip = async () => (await board()).rows.find((r: { id: string }) => r.id === contract.id)
      assert.equal((await board()).selected.id, frozen.selected)
      assert.equal((await slip()).totals.net, 13020)
      assert.ok(!(await slip()).document)
      const focused = async () => (await laborGet('view=gestion&contract=' + contract.id + '&period=' + frozen.selected, token)).json()
      assert.equal((await focused()).periods[0].id, frozen.selected)
      await laborPost('payslip', { title: 'Boleta temporal', period: frozen.selected }, token, true)
      assert.deepEqual((await focused()).periods, [])
      await payAction('CERRADO', 'reopen', { reason: 'Con boleta' }, 409)
      const signed = await records()
      assert.equal(signed.unsigned, 0)
      assert.equal(signed.documents, 1)
      const detail = await (await laborGet('view=expediente&contract=' + contract.id, token)).json()
      assert.equal(detail.workers.length, 1)
      assert.equal(detail.detail.documents.length, 1)
      assert.equal(detail.detail.documents[0].id, document.id)
      const payslip = (await snapshot()).detail.documents.find((d: { kind: string }) => d.kind === 'BOLETA')
      assert.equal((await slip()).document.id, payslip.id)
      const preview = await fetch(labor + '/documents/' + payslip.id + '?view=gestion', { headers: { authorization: 'Bearer ' + token } })
      assert.ok((await preview.text()).startsWith('%PDF'))
      assert.equal((await slip()).document.receivedAt, null)
      const received = await fetch(labor + '/documents/' + payslip.id, { headers: { authorization: 'Bearer ' + employeeLogin.token } })
      assert.equal(received.status, 200)
      assert.ok((await received.text()).startsWith('%PDF'))
      assert.ok((await slip()).document.receivedAt)
      assert.ok((await snapshot()).detail.documents.find((d: { id: string }) => d.id === payslip.id).receivedAt)
      assert.ok((await snapshot()).detail.punches.length)
    }
    finally {
      const documents = await db.laborDocument.findMany({ where: { contractId: contract.id } })
      for (const doc of documents) {
        for (const path of [doc.path, doc.signedPath]) if (path) await unlink(join(uploadsDirectory, path))
      }
      await db.laborDocument.deleteMany({ where: { contractId: contract.id } })
      for (const folder of ['boletas', 'contratos']) await removeEmptyTestDirectory('company', companyId, 'personal', contract.employeeId, folder)
      await removeEmptyTestDirectory('company', companyId, 'personal', contract.employeeId)
      await removeEmptyTestDirectory('company', companyId, 'personal')
      await removeEmptyTestDirectory('company', companyId)
      await db.user.update({ where: { id: account.id }, data: { roleId: oldRole } })
    }
    await payAction('CERRADO', 'reopen', { reason: 'Prueba sin boletas' })
    await act('REABRIR', 200, 'Corrección autorizada')
    assert.equal(await payData(), null)
    const pendingPay = await get(base + periods)
    assert.equal(pendingPay.pending[0].id, frozen.selected)
    assert.equal(pendingPay.pending[0].status, 'ABIERTO')
    assert.equal(pendingPay.pending[0].end, prior)
    assert.equal((await post(attendance, fix, token)).status, 200)
    const reopened = await loadTimesheet()
    assert.equal(reopened.report.rows[0].extra, 0)
    assert.equal(reopened.events[0].reason, 'Corrección autorizada')
    await db.employmentContract.update({ where: { id: contract.id }, data: { startDate: new Date(fields.startDate) } })
    const saved = await db.user.findUniqueOrThrow({ where: { id: account.id } })
    assert.equal(saved.roleId, account.roleId)
    assert.equal(saved.passwordHash, account.passwordHash)
    assert.equal((await post(resource + c.id + '/hire', input, token)).status, 409)
    const final = await db.opening.findUniqueOrThrow({ where: { id: opening.id } })
    assert.equal(final.filled, 2)
    assert.equal(final.status, 'CERRADA')
    assert.equal((await get(board + '/count')).count, 1)
    const rows = await get(board)
    assert.equal(rows.filter((row: { status: string }) => row.status === 'CONTRATADA').length, 2)
    const hired = rows.find((row: { id: string }) => row.id === a.id)
    assert.equal(hired.fullName, input.fullName)
    assert.equal(hired.contract.start, fields.startDate)
    assert.equal(hired.contract.end, fields.endDate)
    assert.equal(hired.contract.type, fields.contractType)
    assert.equal(hired.job.available, 0)
    assert.equal('monthlySalary' in hired.contract, false)
    assert.equal(await db.employee.count({ where: { companyId } }), 2)
    assert.equal(await db.applicationEvent.count({ where: { authorId: account.id, status: 'CONTRATADA' } }), 2)
  }
  finally {
    await db.$transaction([
      db.wellnessActivity.deleteMany({ where: { companyId } }),
      db.course.deleteMany({ where: { companyId } }),
      db.reviewPeriod.deleteMany({ where: { companyId } }),
      db.reviewForm.deleteMany({ where: { companyId } }),
      db.employmentContract.deleteMany({ where: { employee: { companyId } } }),
      db.employee.deleteMany({ where: { companyId } }),
      db.application.deleteMany({ where: { candidate: { companyId } } }),
      db.candidate.deleteMany({ where: { companyId } }),
      db.opening.deleteMany({ where: { branch: { companyId } } }),
      db.scheduleDefault.deleteMany({ where: { branch: { companyId } } }),
      db.branchArea.deleteMany({ where: { branch: { companyId } } }),
      db.branch.deleteMany({ where: { companyId } }),
      db.company.deleteMany({ where: { id: companyId } }),
      db.user.deleteMany({ where: { email: { in: [email, newEmail] } } }),
    ])
    await disconnectPrisma()
  }
})
