import 'dotenv/config'
import { removeEmptyTestDirectory } from './upload-cleanup'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import type { AuthResponse } from '../shared/types/auth'
import type { Branch, Company, CompanyDetail } from '../shared/types/company'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'

const baseUrl = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
const prisma = usePrisma()
const companyIds: string[] = []
let userId: string | undefined
let token: string
let company: Company
let other: Company
const suffix = randomUUID().slice(0, 8)

async function request(path: string, method = 'GET', body?: unknown, credential: string | null = token) {
  return fetch(`${baseUrl}${path}`, {
    method, headers: {
      ...(credential ? { authorization: `Bearer ${credential}` } : {}),
      ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
}

function companyInput(extra: Record<string, unknown> = {}) {
  return { ruc: `20${randomInt(100000000, 999999999)}`, legalName: `Empresa de prueba ${suffix}`, active: true, ...extra }
}
function branchInput(extra: Record<string, unknown> = {}) {
  return { code: `SEDE-${randomUUID().slice(0, 6)}`, name: 'Sede de prueba', active: true, isMain: false, ...extra }
}
async function createCompany(extra: Record<string, unknown> = {}) {
  const response = await request('/api/core/companies', 'POST', companyInput(extra))
  assert.equal(response.status, 201, await response.clone().text())
  const record: Company = await response.json()
  companyIds.push(record.id)
  return record
}
async function detail(id = company.id): Promise<CompanyDetail> {
  const response = await request(`/api/core/companies/${id}`)
  assert.equal(response.status, 200)
  return response.json()
}

before(async () => {
  const username = `companies_test_${randomUUID().replaceAll('-', '')}`
  const credentials = { username, password: `Companies#${randomUUID()}` }
  const registration: AuthResponse = await request('/api/core/auth/register', 'POST', {
    ...credentials, name: 'Prueba de empresas', email: `${username}@example.test`,
  }, null).then(result => result.json())
  assert.equal(registration.success, true, registration.message)
  userId = registration.user?.id
  assert.ok(userId)
  const login: AuthResponse = await request('/api/core/auth/login', 'POST', credentials, null).then(result => result.json())
  assert.equal(login.success, true, login.message)
  assert.ok(login.token)
  token = login.token
})
after(async () => {
  try {
    await prisma.branch.deleteMany({ where: { companyId: { in: companyIds } } })
    await prisma.company.deleteMany({ where: { id: { in: companyIds } } })
    if (userId) await prisma.user.deleteMany({ where: { id: userId } })
    for (const id of companyIds) {
      await removeEmptyTestDirectory('company', id, 'logo')
      await removeEmptyTestDirectory('company', id)
    }
  }
  finally { await disconnectPrisma() }
})

test('empresas, sedes y logos requieren una sesión vigente', async () => {
  const id = randomUUID()
  for (const credential of [null, 'invalido']) {
    for (const [path, method] of [
      ['/api/core/companies', 'GET'], ['/api/core/companies', 'POST'], ['/api/core/companies/lookup-ruc?ruc=20131312955', 'GET'], [`/api/core/companies/${id}`, 'GET'],
      [`/api/core/companies/${id}`, 'PUT'], [`/api/core/companies/${id}/branches`, 'POST'],
      [`/api/core/companies/${id}/branches/${randomUUID()}`, 'PUT'],
      [`/api/core/companies/${id}/logo`, 'GET'], [`/api/core/companies/${id}/logo`, 'POST'], [`/api/core/companies/${id}/logo`, 'DELETE'],
    ]) assert.equal((await request(path!, method!, undefined, credential)).status, 401, `${method} ${path}`)
  }
})

test('crea empresas sin sedes, normaliza datos e ignora campos no permitidos', async () => {
  company = await createCompany({
    legalName: `  Empresa de prueba ${suffix}  `, tradeName: ' Empresa comercial ', email: ' EMPRESA@EXAMPLE.TEST ',
    address: ' Dirección fiscal ', department: ' Lima ', province: ' Lima ', district: ' Miraflores ', phone: ' 123456789 ',
    branches: [{ code: 'INJECT', name: 'No crear' }], logo: 'No aceptar',
  })
  other = await createCompany()
  assert.equal(company.legalName, `Empresa de prueba ${suffix}`)
  assert.equal(company.email, 'empresa@example.test')
  assert.equal(company.address, 'Dirección fiscal')
  assert.equal(company.branchCount, 0)
  assert.equal(company.logoUrl, null)
  assert.deepEqual((await detail()).branches, [])
  const list: Company[] = await request('/api/core/companies').then(response => response.json())
  assert.ok(list.some(row => row.id === company.id))
})

test('valida el RUC de consulta antes de contactar al proveedor', async () => {
  for (const query of ['', '?ruc=123', '?ruc=abcdefghijk', '?ruc=20131312955&ruc=20100070970']) {
    assert.equal((await request(`/api/core/companies/lookup-ruc${query}`)).status, 422)
  }
})

test('valida campos y rechaza RUC duplicado sin alterar otra empresa', async () => {
  for (const invalid of [[], {}, companyInput({ ruc: '123' }), companyInput({ legalName: ' ' }), companyInput({ email: 'sin-correo' }), companyInput({ active: 'true' })]) {
    assert.equal((await request('/api/core/companies', 'POST', invalid)).status, 422)
  }
  const duplicate = companyInput({ ruc: company.ruc })
  const responses = await Promise.all([request('/api/core/companies', 'POST', duplicate), request('/api/core/companies', 'POST', duplicate)])
  assert.deepEqual(responses.map(response => response.status), [409, 409])
  assert.equal((await request(`/api/core/companies/${other.id}`, 'PUT', { ...other, ruc: company.ruc })).status, 409)
  assert.equal((await detail(other.id)).company.ruc, other.ruc)
})

test('las sedes pertenecen a su empresa y su código es único dentro de ella', async () => {
  const data = branchInput({ code: ' centro ', companyId: other.id, address: ' Dirección de sede ' })
  const response = await request(`/api/core/companies/${company.id}/branches`, 'POST', data)
  assert.equal(response.status, 201)
  const branch: Branch = await response.json()
  assert.equal(branch.companyId, company.id)
  assert.equal(branch.code, 'CENTRO')
  assert.equal(branch.address, 'Dirección de sede')
  assert.notEqual(branch.address, company.address)
  assert.equal((await request(`/api/core/companies/${company.id}/branches`, 'POST', data)).status, 409)
  assert.equal((await request(`/api/core/companies/${other.id}/branches`, 'POST', data)).status, 201)
  assert.equal((await request(`/api/core/companies/${other.id}/branches/${branch.id}`, 'PUT', { ...data, name: 'No cambiar' })).status, 404)
  assert.equal((await detail()).branches[0]?.name, branch.name)
  assert.equal((await request('/api/core/companies/no-es-uuid')).status, 404)
  assert.equal((await request(`/api/core/companies/${randomUUID()}/branches`, 'POST', data)).status, 404)
})

test('mantiene una sola sede principal ante concurrencia y revierte cambios fallidos', async () => {
  const responses = await Promise.all([
    request(`/api/core/companies/${company.id}/branches`, 'POST', branchInput({ code: 'PRINCIPAL-A', isMain: true })),
    request(`/api/core/companies/${company.id}/branches`, 'POST', branchInput({ code: 'PRINCIPAL-B', isMain: true })),
  ])
  assert.deepEqual(responses.map(response => response.status), [201, 201])
  const branches = (await detail()).branches
  const main = branches.find(branch => branch.isMain)!
  assert.equal(branches.filter(branch => branch.isMain).length, 1)
  assert.equal((await request(`/api/core/companies/${company.id}/branches`, 'POST', branchInput({ code: 'CENTRO', isMain: true }))).status, 409)
  assert.equal((await detail()).branches.find(branch => branch.isMain)?.id, main.id)
  assert.equal((await request(`/api/core/companies/${company.id}/branches/${main.id}`, 'PUT', { ...main, active: false })).status, 422)
  const replacement = branches.find(branch => !branch.isMain)!
  assert.equal((await request(`/api/core/companies/${company.id}/branches/${replacement.id}`, 'PUT', { ...replacement, isMain: true })).status, 200)
  const current = (await detail()).branches
  assert.equal(current.filter(branch => branch.isMain).length, 1)
  assert.equal(current.find(branch => branch.isMain)?.id, replacement.id)
})

test('desactiva empresas y sedes conservando sus registros', async () => {
  const branch = (await detail()).branches.find(branch => !branch.isMain)!
  assert.equal((await request(`/api/core/companies/${company.id}/branches/${branch.id}`, 'PUT', { ...branch, active: false })).status, 200)
  assert.equal((await request(`/api/core/companies/${company.id}`, 'PUT', { ...company, active: false })).status, 200)
  const result = await detail()
  assert.equal(result.company.active, false)
  assert.equal(result.branches.find(row => row.id === branch.id)?.active, false)
  assert.equal(result.branches.length, 3)
  assert.equal(result.company.address, 'Dirección fiscal')
  assert.equal((await request(`/api/core/companies/${company.id}`, 'PUT', { ...company, active: true })).status, 200)
})

test('el logo es privado, conserva proporciones y rechaza contenido inválido', async () => {
  const png = await sharp({ create: { width: 800, height: 400, channels: 4, background: '#222222' } }).png().withExifMerge({ IFD0: { Artist: 'Prueba' } }).toBuffer()
  async function upload(bytes: Buffer, type: string) {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(bytes)], { type }), 'logo.png')
    return request(`/api/core/companies/${company.id}/logo`, 'POST', form)
  }
  const response = await upload(png, 'image/png')
  assert.equal(response.status, 200)
  const updated: Company = await response.json()
  assert.ok(updated.logoUrl)
  const saved = await prisma.company.findUniqueOrThrow({ where: { id: company.id } })
  assert.ok(saved.logoPath?.startsWith(`company/${company.id}/logo/`))
  const image = await fetch(`${baseUrl}${updated.logoUrl}`, { headers: { cookie: `talento_auth_token=${encodeURIComponent(token)}` } })
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/webp')
  assert.equal(image.headers.get('cache-control'), 'private, no-store')
  const metadata = await sharp(Buffer.from(await image.arrayBuffer())).metadata()
  assert.equal(metadata.width, 512)
  assert.equal(metadata.height, 256)
  assert.equal(metadata.exif, undefined)
  assert.equal((await fetch(`${baseUrl}${updated.logoUrl}`)).status, 401)
  for (const [bytes, type] of [[Buffer.from('<svg/>'), 'image/svg+xml'], [Buffer.from('falso'), 'image/png'], [Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png']] as const) {
    assert.equal((await upload(bytes, type)).status, 422)
    assert.equal((await detail()).company.logoUrl, updated.logoUrl)
  }
  assert.equal((await request(`/api/core/companies/${company.id}/logo`, 'DELETE')).status, 200)
  assert.equal((await detail()).company.logoUrl, null)
  assert.equal((await request(`/api/core/companies/${company.id}/logo`)).status, 404)
})

test('las pantallas SSR protegen el acceso y renderizan los datos', async () => {
  for (const path of ['/empresas', '/empresas/nueva', `/empresas/${company.id}`]) {
    assert.equal((await fetch(`${baseUrl}${path}`, { redirect: 'manual' })).status, 302, path)
    const response = await fetch(`${baseUrl}${path}`, { headers: { cookie: `talento_auth_token=${encodeURIComponent(token)}` } })
    assert.equal(response.status, 200, path)
    const html = await response.text()
    assert.match(html, /data-slot="sidebar-wrapper"/)
    assert.equal(/Failed to resolve component|useCompanies is not defined/.test(html), false, `Componentes sin resolver en ${path}`)
    if (path === `/empresas/${company.id}`) assert.ok(html.includes(company.ruc))
  }
})
