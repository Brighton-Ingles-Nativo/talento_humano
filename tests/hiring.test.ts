import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import test from 'node:test'
import { usePrisma, disconnectPrisma } from '../server/utils/prisma'
import { normalizeDniDate, parseHire } from '../shared/utils/hiring.ts'
import { calendarFor, type Planner } from '../shared/utils/schedules.ts'
import { DniperuService } from '../server/utils/dniperu-service'
import { buscarUbigeoInei } from '../server/utils/ubigeo-inei'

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
    const registration = await post('/api/auth/register', { username, email, password, name: 'Prueba temporal' }).then(r => r.json())
    assert.ok(registration.success)
    const account = await db.user.findUniqueOrThrow({ where: { username } })
    const login = await post('/api/auth/login', { username, password }).then(r => r.json())
    const token = login.token
    assert.ok(token)
    const branch = await db.branch.create({ data: {
      name: 'Prueba', code: 'TEST', company: { create: { id: companyId, legalName: 'Prueba temporal', ruc: '20' + randomInt(100000000, 999999999) } },
    } })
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
    const resource = '/api/applications/' + companyId + '/'
    const path = resource + a.id
    const board = base + '/api/hiring/' + companyId
    const get = (url: string) => fetch(url, { headers: { authorization: 'Bearer ' + token } }).then(r => r.json())
    assert.equal((await fetch(board)).status, 401)
    assert.deepEqual(await get(base + '/api/hiring/' + randomUUID()), [])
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
    assert.equal((await post('/api/auth/activate', activation)).status, 200)
    assert.equal((await post('/api/auth/activate', activation)).status, 410)
    assert.ok((await post('/api/auth/login', { username: newEmail, password: activation.password }).then(r => r.json())).success)
    const contract = await db.employmentContract.findUniqueOrThrow({ where: { applicationId: a.id }, include: { employee: true } })
    assert.equal(contract.employee.dni, fields.dni)
    assert.equal(contract.employee.dniUbigeo, input.dniUbigeo)
    assert.equal(contract.employee.fullName, input.fullName)
    assert.equal((await db.application.findUniqueOrThrow({ where: { id: a.id } })).fullName, a.fullName)
    assert.equal(contract.monthlySalary.toString(), fields.monthlySalary)
    assert.equal(contract.employee.id, receipt.employeeId)
    const planning = '/api/schedules/' + companyId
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
      db.employmentContract.deleteMany({ where: { employee: { companyId } } }),
      db.employee.deleteMany({ where: { companyId } }),
      db.application.deleteMany({ where: { candidate: { companyId } } }),
      db.candidate.deleteMany({ where: { companyId } }),
      db.opening.deleteMany({ where: { branch: { companyId } } }),
      db.branch.deleteMany({ where: { companyId } }),
      db.company.deleteMany({ where: { id: companyId } }),
      db.user.deleteMany({ where: { email: { in: [email, newEmail] } } }),
    ])
    await disconnectPrisma()
  }
})
