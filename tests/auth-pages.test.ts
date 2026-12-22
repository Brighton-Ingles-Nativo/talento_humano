import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import type { AuthResponse, User } from '../shared/types/auth'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'

const baseUrl = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
const prisma = usePrisma()
let user: User
let token: string

async function page(path: string, credential?: string) {
  return fetch(`${baseUrl}${path}`, {
    redirect: 'manual',
    headers: credential ? { cookie: `talento_auth_token=${encodeURIComponent(credential)}` } : undefined,
    signal: AbortSignal.timeout(10000),
  })
}

function assertPublicLayout(html: string, path: string) {
  assert.doesNotMatch(html, /<header(?:\s|>)/, path)
  assert.doesNotMatch(html, /data-slot="(?:sidebar-wrapper|sidebar-trigger|breadcrumb)"/, path)
}

before(async () => {
  const username = `ssr_test_${randomUUID().replaceAll('-', '')}`
  const registration: AuthResponse = await fetch(`${baseUrl}/api/core/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, email: `${username}@example.test`, name: username, password: 'SSR-test#2026' }),
  }).then(response => response.json())
  assert.equal(registration.success, true, registration.message)
  assert.ok(registration.user)
  user = registration.user

  const login: AuthResponse = await fetch(`${baseUrl}/api/core/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: 'SSR-test#2026' }),
  }).then(response => response.json())
  assert.equal(login.success, true, login.message)
  assert.ok(login.token)
  token = login.token
})

after(async () => {
  try {
    if (user) await prisma.user.deleteMany({ where: { id: user.id } })
  }
  finally {
    await disconnectPrisma()
  }
})

test('la portada, login y registro se renderizan para visitantes anónimos', async () => {
  for (const path of ['/', '/login', '/register']) {
    const response = await page(path)
    assert.equal(response.status, 200, path)
    const html = await response.text()
    assert.doesNotMatch(html, /useAuth is not defined/)
    assertPublicLayout(html, path)
  }
})

test('las páginas protegidas redirigen al login sin sesión', async () => {
  for (const path of ['/dashboard', '/profile', '/users']) {
    const response = await page(path)
    assert.ok([301, 302, 303, 307, 308].includes(response.status), path)
    assert.equal(new URL(response.headers.get('location')!, baseUrl).pathname, '/login')
  }
})

test('una recarga de dashboard o perfil restaura al usuario durante SSR', async () => {
  for (const path of ['/dashboard', '/profile']) {
    const response = await page(path, token)
    assert.equal(response.status, 200, path)
    const html = await response.text()
    assert.ok(html.includes(user.name), path)
    assert.match(html, /data-slot="sidebar-wrapper"/, path)
    assert.match(html, /data-slot="breadcrumb"/, path)
  }
  const guest = await page('/login', token)
  assert.equal(guest.status, 302)
  assert.equal(new URL(guest.headers.get('location')!, baseUrl).pathname, '/dashboard')
})

test('el estado autenticado no se comparte con otras solicitudes SSR', async () => {
  const authenticated = await page('/', token)
  assert.ok((await authenticated.text()).includes(user.name))
  const anonymous = await page('/')
  assert.equal(anonymous.status, 200)
  assert.equal((await anonymous.text()).includes(user.name), false)

  const invalid = await page('/dashboard', 'token-invalido')
  assert.equal(invalid.status, 302)
  assert.equal(new URL(invalid.headers.get('location')!, baseUrl).pathname, '/login')
})

test('el middleware admin rechaza al usuario con rol básico', async () => {
  assert.equal((await page('/users', token)).status, 403)
})

test('las páginas públicas no montan la navegación interna con un token inválido', async () => {
  for (const path of ['/', '/login', '/register']) {
    const response = await page(path, 'token-invalido')
    assert.equal(response.status, 200, path)
    assertPublicLayout(await response.text(), path)
  }
})

test('al cerrar sesión se vuelve al acceso sin cabecera ni navegación privada', async () => {
  const response: AuthResponse = await fetch(`${baseUrl}/api/core/auth/logout`, {
    method: 'POST', headers: { authorization: `Bearer ${token}` },
  }).then(result => result.json())
  assert.equal(response.success, true, response.message)
  const login = await page('/login', token)
  assert.equal(login.status, 200)
  assertPublicLayout(await login.text(), '/login')
  const dashboard = await page('/dashboard', token)
  assert.equal(dashboard.status, 302)
  assert.equal(new URL(dashboard.headers.get('location')!, baseUrl).pathname, '/login')
})
