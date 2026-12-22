import 'dotenv/config'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { after, test } from 'node:test'
import bcryptjs from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { AuthResponse, User } from '../shared/types/auth'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'

const baseUrl = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
const prisma = usePrisma()
const createdUsers = new Set<string>()
const password = 'Prisma-auth-test#2026'

async function request(path: string, method = 'GET', body?: unknown, token?: string): Promise<AuthResponse> {
  const response = await fetch(`${baseUrl}/api/core/auth/${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  assert.equal(response.status, 200)
  return response.json()
}

function publicUser(response: AuthResponse): User {
  assert.equal(response.success, true, response.message)
  assert.ok(response.user)
  assert.equal('password' in response.user, false)
  assert.equal('passwordHash' in response.user, false)
  return response.user
}

async function register(overrides: Record<string, unknown> = {}) {
  const username = `auth_test_${randomUUID().replaceAll('-', '')}`
  const body = { username, email: `${username}@example.test`, name: 'Prueba de autenticación', password, ...overrides }
  const response = await request('register', 'POST', body)
  if (response.success && response.user) createdUsers.add(response.user.id)
  return { body, response }
}

async function account() {
  const registration = await register()
  return publicUser(registration.response)
}

async function login(user: User, rememberMe = false) {
  const response = await request('login', 'POST', { username: user.username, password, rememberMe })
  publicUser(response)
  assert.ok(response.token)
  return response.token
}

function claims(token: string) {
  const payload = jwt.decode(token)
  assert.ok(payload && typeof payload === 'object')
  assert.equal(typeof payload.sessionId, 'string')
  return payload
}

after(async () => {
  try {
    await prisma.user.deleteMany({ where: { id: { in: [...createdUsers] } } })
  }
  finally {
    await disconnectPrisma()
  }
})

test('registra en PostgreSQL con hash de contraseña y no permite elegir el rol admin', async () => {
  const admin = await prisma.role.findUniqueOrThrow({ where: { name: 'admin' } })
  const { response } = await register({ role_id: admin.id })
  const user = publicUser(response)
  assert.equal(user.role?.name, 'user')
  assert.equal(user.role?.permissions.admin, undefined)
  assert.ok(Number.isFinite(Date.parse(user.created_at)))

  const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
  assert.notEqual(stored.passwordHash, password)
  assert.equal(await bcryptjs.compare(password, stored.passwordHash), true)
})

test('rechaza duplicados y resuelve registros concurrentes sin duplicar identidades', async () => {
  const { body, response } = await register()
  publicUser(response)
  assert.equal((await request('register', 'POST', body)).success, false)

  const username = `auth_race_${randomUUID().replaceAll('-', '')}`
  const responses = await Promise.all([
    register({ username, email: `${username}@example.test` }),
    register({ username, email: `${username}@example.test` }),
  ])
  assert.equal(responses.filter(item => item.response.success).length, 1)
  assert.equal(await prisma.user.count({ where: { username } }), 1)
})

test('inicia sesión con usuario o correo y guarda las sesiones de 24 horas y 30 días', async () => {
  const user = await account()
  assert.equal((await request('login', 'POST', { username: user.username, password: 'incorrecta' })).success, false)

  for (const rememberMe of [false, true]) {
    const response = await request('login', 'POST', {
      username: rememberMe ? user.email.toUpperCase() : user.username,
      password,
      rememberMe,
    })
    publicUser(response)
    assert.ok(response.token)
    const payload = claims(response.token)
    assert.equal(payload.exp! - payload.iat!, rememberMe ? 30 * 86400 : 86400)
    const session = await prisma.userSession.findUniqueOrThrow({ where: { id: payload.sessionId } })
    assert.equal(session.userId, user.id)
    assert.equal(session.rememberMe, rememberMe)
    assert.equal(session.tokenHash, createHash('sha256').update(response.token).digest('hex'))
    assert.ok(Math.abs(session.expiresAt.getTime() - payload.exp! * 1000) < 2000)
  }
})

test('los endpoints protegidos rechazan solicitudes sin token y tokens inválidos', async () => {
  for (const [path, method] of [
    ['me', 'GET'], ['logout', 'POST'], ['update-profile', 'PUT'], ['change-password', 'PUT'],
  ]) {
    assert.equal((await request(path!, method!, method === 'GET' ? undefined : {})).success, false)
    assert.equal((await request(path!, method!, method === 'GET' ? undefined : {}, 'token-invalido')).success, false)
  }
  assert.equal((await request('register', 'POST', [])).success, false)
  assert.equal((await request('login', 'POST', { username: 42, password: {} })).success, false)
})

test('actualiza el perfil, conserva el contrato público y protege las identidades únicas', async () => {
  const user = await account()
  const other = await account()
  const token = await login(user)
  const email = `updated_${randomUUID()}@example.test`
  const response = await request('update-profile', 'PUT', {
    name: 'Nombre actualizado', email, pic_user: 'https://example.test/profile.png',
    active: false, role_id: 'no-permitido',
  }, token)
  const updated = publicUser(response)
  assert.equal(updated.name, 'Nombre actualizado')
  assert.equal(updated.email, email)
  assert.equal(updated.pic_user, 'https://example.test/profile.png')
  assert.equal(updated.active, true)
  assert.equal(updated.role_id, user.role_id)
  assert.equal((await request('update-profile', 'PUT', { email: other.email }, token)).success, false)
  assert.equal((await request('update-profile', 'PUT', { email: 'incorrecto' }, token)).success, false)
  const cleared = publicUser(await request('update-profile', 'PUT', { pic_user: null }, token))
  assert.equal(cleared.pic_user, null)
  assert.equal(publicUser(await request('me', 'GET', undefined, token)).email, email)
})

test('valida la contraseña actual y persiste el cambio de contraseña', async () => {
  const user = await account()
  const token = await login(user)
  const newPassword = 'Nueva-contraseña#2026'
  assert.equal((await request('change-password', 'PUT', {
    currentPassword: 'incorrecta', newPassword, confirmPassword: newPassword,
  }, token)).success, false)
  assert.equal((await request('change-password', 'PUT', {
    currentPassword: password, newPassword, confirmPassword: 'otra-contraseña',
  }, token)).success, false)
  assert.equal((await request('change-password', 'PUT', {
    currentPassword: password, newPassword, confirmPassword: newPassword,
  }, token)).success, true)
  assert.equal((await request('login', 'POST', { username: user.username, password })).success, false)
  publicUser(await request('login', 'POST', { username: user.username, password: newPassword }))
})

test('revoca únicamente la sesión cerrada y rechaza un token distinto para la misma sesión', async () => {
  const user = await account()
  const token = await login(user)
  const anotherToken = await login(user)
  const secret = process.env.NUXT_JWT_SECRET
  assert.ok(secret)
  const payload = claims(token)
  const differentToken = jwt.sign({ ...payload, nonce: randomUUID() }, secret, { algorithm: 'HS256' })
  assert.equal((await request('me', 'GET', undefined, differentToken)).success, false)
  assert.equal((await request('logout', 'POST', {}, token)).success, true)
  assert.equal((await request('me', 'GET', undefined, token)).success, false)
  publicUser(await request('me', 'GET', undefined, anotherToken))
})

test('rechaza las sesiones vencidas y las cuentas desactivadas', async () => {
  const user = await account()
  const token = await login(user)
  await prisma.userSession.update({ where: { id: claims(token).sessionId }, data: { expiresAt: new Date(0) } })
  assert.equal((await request('me', 'GET', undefined, token)).success, false)

  const activeToken = await login(user)
  await prisma.user.update({ where: { id: user.id }, data: { active: false } })
  assert.equal((await request('me', 'GET', undefined, activeToken)).success, false)
  assert.equal((await request('login', 'POST', { username: user.username, password })).success, false)
})
