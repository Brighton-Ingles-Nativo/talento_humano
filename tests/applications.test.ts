import 'dotenv/config'
import { removeEmptyTestDirectory } from './upload-cleanup'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { unlink } from 'node:fs/promises'
import { readResume, resumeFile } from '../server/domains/rrhh/seleccion/services/resume-storage'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'
import type { AuthResponse } from '../shared/types/auth'
import { parseApplicant, parseReview } from '../shared/utils/applications.ts'

const contact = { fullName: 'Nombre de prueba', phone: '999999999', email: randomUUID() + '@example.test' }
test('valida contactos y seguimiento', () => {
  assert.deepEqual(parseApplicant({ ...contact, email: contact.email.toUpperCase() }), contact)
  assert.equal(parseApplicant({ ...contact, phone: '1' }), null)
  assert.equal(parseApplicant({ ...contact, email: 'sin-correo' }), null)
  assert.equal(parseReview({ status: 'CONTRATADA' }), null)
  assert.equal(parseReview({ status: 'RECIBIDA', note: 'a'.repeat(1501) }), null)
})

test('portal y registro manual comparten candidato, aíslan CV y conservan historial', async () => {
  const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname))
  const db = usePrisma()
  const username = 'test_' + randomUUID().replaceAll('-', '')
  const credentials = { username, password: randomUUID() }
  const companyId = randomUUID()
  const json = (body: unknown) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const pdf = '%PDF-1.4\nEjemplo\n%%EOF'
  function form(cv = pdf, consent = true) {
    const body = new FormData()
    for (const [key, value] of Object.entries(contact)) body.append(key, value)
    if (consent) body.append('consent', 'yes')
    body.append('resume', new Blob([cv], { type: 'application/pdf' }), 'cv.pdf')
    return { method: 'POST', body }
  }
  try {
    const auth: AuthResponse = await fetch(base + '/api/core/auth/register', json({ ...credentials, email: username + '@example.test', name: 'Prueba temporal' })).then(r => r.json())
    assert.ok(auth.user, auth.message)
    const login: AuthResponse = await fetch(base + '/api/core/auth/login', json(credentials)).then(r => r.json())
    assert.ok(login.token)
    const headers = { authorization: 'Bearer ' + login.token }
    const company = await db.company.create({
      data: { id: companyId, legalName: 'Prueba temporal', ruc: '20' + randomInt(100000000, 999999999), branches: { create: { name: 'Prueba', code: 'TEST' } } },
      include: { branches: true },
    })
    await db.branchArea.create({ data: { branchId: company.branches[0]!.id, name: 'Test' } })
    const create = () => db.opening.create({ data: {
      branchId: company.branches[0]!.id, creatorId: auth.user!.id, title: 'Prueba temporal', area: 'Test',
      vacancies: 1, requirements: 'Prueba', status: 'PUBLICADA', publishedAt: new Date(),
    } })
    const first = await create()
    const second = await create()
    const portal = base + '/api/rrhh/seleccion/jobs/' + first.id + '/apply'
    const api = base + '/api/rrhh/seleccion/applications/' + companyId
    assert.equal((await fetch(portal, form('incorrecto'))).status, 400)
    assert.equal((await fetch(portal, form(pdf, false))).status, 400)
    const submitted = await fetch(portal, form())
    assert.equal(submitted.status, 201, (await submitted.text()).slice(0, 250))
    assert.equal((await fetch(portal, form())).status, 409)
    assert.equal((await fetch(api + '/' + second.id + '/register', { ...form(pdf, false), headers })).status, 201)
    assert.equal(await db.candidate.count({ where: { companyId } }), 1)
    assert.equal(await db.user.count({ where: { email: contact.email } }), 0)
    const entry = await db.application.findFirstOrThrow({ where: { openingId: first.id } })
    assert.equal(entry.resumePath, `company/${companyId}/postulaciones/${entry.id}/cv.pdf`)
    assert.equal((await readResume(companyId, entry.id, entry.resumePath)).toString(), pdf)
    assert.throws(() => resumeFile(companyId, entry.id, '../otro.pdf'))
    assert.throws(() => resumeFile(randomUUID(), entry.id, entry.resumePath))
    const resource = api + '/' + entry.id
    assert.equal((await fetch(resource + '/resume')).status, 401)
    assert.equal((await fetch(resource.replace(companyId, randomUUID()) + '/resume', { headers })).status, 404)
    assert.equal(await fetch(resource + '/resume', { headers }).then(r => r.text()), pdf)
    const review = { method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ from: 'RECIBIDA', status: 'ENTREVISTA', note: 'Prueba' }) }
    assert.equal((await fetch(resource, review)).status, 200)
    assert.equal((await fetch(resource, review)).status, 409)
    const list = await fetch(api, { headers }).then(r => r.json())
    assert.equal(list.applications.length, 2)
    assert.equal('resume' in list.applications[0], false)
    assert.equal('resumePath' in list.applications[0], false)
    assert.equal(list.applications.find((a: { id: string }) => a.id === entry.id).history[0].status, 'ENTREVISTA')
    const other = list.applications.find((a: { openingId: string }) => a.openingId === second.id)
    const endpoint = api + '/' + other.id + '/interviews'
    const postInterview = (body: object, url = endpoint) => fetch(url, {
      method: 'POST', headers: review.headers, body: JSON.stringify(body),
    })
    const meeting = { action: 'schedule', date: '2026-02-12', time: '09:30', interviewerId: auth.user.id, mode: 'PRESENCIAL', location: 'Oficina' }
    assert.equal((await postInterview(meeting, endpoint.replace(companyId, randomUUID()))).status, 404)
    assert.equal((await postInterview({ ...meeting, mode: 'VIRTUAL' })).status, 400)
    const scheduled = await postInterview(meeting).then(r => r.json())
    assert.equal(scheduled.status, 'ENTREVISTA')
    assert.equal((await postInterview(meeting, resource + '/interviews')).status, 409)
    const change = { ...meeting, action: 'reschedule', id: scheduled.id, version: 1, time: '10:30' }
    assert.equal((await postInterview(change)).status, 200)
    assert.equal((await postInterview(change)).status, 409)
    const outcome = { action: 'result', id: scheduled.id, version: 2, result: 'FAVORABLE', feedback: 'Prueba de entrevista' }
    assert.equal((await postInterview(outcome)).status, 200)
    assert.equal((await postInterview(outcome)).status, 409)
    const extra = await postInterview(meeting).then(r => r.json())
    assert.equal((await postInterview({ action: 'cancel', id: extra.id, version: 1 })).status, 200)
    const updated = await fetch(api, { headers }).then(r => r.json())
    const reviewed = updated.applications.find((a: { id: string }) => a.id === other.id)
    assert.equal(reviewed.status, 'ENTREVISTA')
    assert.equal(reviewed.interviews[0].scheduledAt, '2026-02-12T15:30:00.000Z')
    assert.equal(reviewed.interviews[0].result, 'FAVORABLE')
    assert.equal(reviewed.interviews[1].status, 'CANCELADA')
    const bank = base + '/api/rrhh/seleccion/talent/' + companyId
    const loadBank = () => fetch(bank, { headers }).then(r => r.json())
    const permission = (authorized: boolean) => fetch(resource + '/talent', {
      method: 'PATCH', headers: review.headers, body: JSON.stringify({ authorized }),
    })
    const reapply = (openingId: string) => fetch(bank + '/' + entry.id + '/' + openingId, { method: 'POST', headers })
    const third = await create()
    assert.equal((await fetch(bank)).status, 401)
    const automatic = await loadBank()
    assert.equal(automatic.candidates.length, 1)
    assert.equal(automatic.candidates[0].applications.length, 2)
    assert.equal(automatic.candidates[0].profileId, null)
    assert.equal((await reapply(third.id)).status, 404)
    assert.equal((await permission(true)).status, 200)
    const authorized = await loadBank()
    assert.match(JSON.stringify(authorized.candidates[0].applications), /Prueba de entrevista/)
    assert.equal(authorized.candidates.length, 1)
    assert.equal(authorized.candidates[0].profileId, entry.id)
    assert.equal(authorized.candidates[0].applications.length, 2)
    assert.equal(authorized.candidates[0].applications.filter((a: { contact: unknown }) => a.contact).length, 1)
    assert.equal((await fetch(bank.replace(companyId, randomUUID()), { headers }).then(r => r.json())).candidates.length, 0)
    assert.equal((await reapply(second.id)).status, 409)
    assert.equal((await reapply(third.id)).status, 201)
    assert.equal((await reapply(third.id)).status, 409)
    const latest = await db.application.findFirstOrThrow({ where: { openingId: third.id } })
    assert.equal(latest.candidateId, entry.candidateId)
    assert.equal(latest.status, 'RECIBIDA')
    assert.equal(latest.source, 'Banco de talentos')
    assert.notEqual(latest.resumePath, entry.resumePath)
    assert.equal((await readResume(companyId, latest.id, latest.resumePath)).toString(), pdf)
    assert.equal((await db.application.findUniqueOrThrow({ where: { id: entry.id } })).status, 'ENTREVISTA')
    assert.equal((await loadBank()).candidates[0].applications.length, 3)
    assert.equal((await permission(false)).status, 200)
    const revoked = await loadBank()
    assert.equal(revoked.candidates.length, 1)
    assert.equal(revoked.candidates[0].profileId, null)
    assert.equal((await reapply(second.id)).status, 404)
    assert.equal(await db.candidate.count({ where: { companyId } }), 1)
    const fourth = await create()
    const optIn = form()
    optIn.body.append('talentConsent', 'yes')
    assert.equal((await fetch(base + '/api/rrhh/seleccion/jobs/' + fourth.id + '/apply', optIn)).status, 201)
    assert.ok((await loadBank()).candidates[0].profileId)
    assert.equal((await loadBank()).candidates.length, 1)
    assert.equal((await loadBank()).candidates[0].applications.length, 4)
    await db.opening.update({ where: { id: first.id }, data: { status: 'CERRADA' } })
    assert.equal((await fetch(portal, form())).status, 404)
  }
  finally {
    const files = await db.application.findMany({ where: { candidate: { companyId } }, select: { id: true, resumePath: true } })
    await db.$transaction([
      db.application.deleteMany({ where: { candidate: { companyId } } }),
      db.candidate.deleteMany({ where: { companyId } }),
      db.opening.deleteMany({ where: { branch: { companyId } } }),
      db.branchArea.deleteMany({ where: { branch: { companyId } } }),
      db.branch.deleteMany({ where: { companyId } }),
      db.company.deleteMany({ where: { id: companyId } }),
      db.user.deleteMany({ where: { username } }),
    ])
    await disconnectPrisma()
    for (const file of files) {
      await unlink(resumeFile(companyId, file.id, file.resumePath))
      await removeEmptyTestDirectory('company', companyId, 'postulaciones', file.id)
    }
    await removeEmptyTestDirectory('company', companyId, 'postulaciones')
    await removeEmptyTestDirectory('company', companyId)
  }
})
