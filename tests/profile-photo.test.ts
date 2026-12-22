import 'dotenv/config'
import { removeEmptyTestDirectory } from './upload-cleanup'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { access, rm } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import type { AuthResponse } from '../shared/types/auth'
import { PROFILE_PHOTO_MAX_BYTES } from '../shared/constants/profile-photo'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'

const baseUrl = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'
const directory = resolve(process.env.NUXT_UPLOADS_DIR || 'uploads')
const prisma = usePrisma()
const users: string[] = []
const pictures = new Set<string>()
let token: string
let otherToken: string
let userId: string
let png: Buffer

async function account() {
  const username = `photo_test_${randomUUID().replaceAll('-', '')}`
  const credentials = { username, password: `Photo#${randomUUID()}` }
  const registration: AuthResponse = await fetch(`${baseUrl}/api/core/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...credentials, name: 'Foto de prueba', email: `${username}@example.test` }),
  }).then(response => response.json())
  assert.equal(registration.success, true, registration.message)
  assert.ok(registration.user)
  users.push(registration.user.id)
  const login: AuthResponse = await fetch(`${baseUrl}/api/core/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(credentials),
  }).then(response => response.json())
  assert.equal(login.success, true, login.message)
  assert.ok(login.token)
  return { token: login.token, id: registration.user.id }
}

async function upload(data: Buffer, type = 'image/png', bearer: string | null = token) {
  const form = new FormData()
  form.append('file', new Blob([new Uint8Array(data)], { type }), '../../foto.png')
  form.append('user_id', users[1]!)
  const response = await fetch(`${baseUrl}/api/core/auth/avatar`, {
    method: 'POST', headers: bearer ? { authorization: `Bearer ${bearer}` } : {}, body: form,
  })
  assert.equal(response.status, 200)
  const result: AuthResponse = await response.json()
  if (result.user?.pic_user) pictures.add(result.user.pic_user)
  return result
}

async function remove(bearer: string | null = token) {
  return fetch(`${baseUrl}/api/core/auth/avatar`, {
    method: 'DELETE', headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  }).then(response => response.json()) as Promise<AuthResponse>
}

before(async () => {
  const owner = await account()
  token = owner.token
  userId = owner.id
  otherToken = (await account()).token
  png = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#527a65' } }).png().withExifMerge({ IFD0: { Artist: 'Metadato de prueba' } }).toBuffer()
})

after(async () => {
  try {
    for (const url of pictures) {
      if (/^\/api\/core\/storage\/avatars\/[0-9a-f-]{36}\.webp$/.test(url)) await rm(join(directory, 'usuarios', userId, 'perfil', basename(url)), { force: true })
    }
    await prisma.user.deleteMany({ where: { id: { in: users } } })
    if (userId) {
      await removeEmptyTestDirectory('usuarios', userId, 'perfil')
      await removeEmptyTestDirectory('usuarios', userId)
    }
  }
  finally {
    await disconnectPrisma()
  }
})

test('subir o quitar la foto requiere una sesión válida', async () => {
  for (const credential of [null, 'token-invalido']) {
    assert.equal((await upload(png, 'image/png', credential)).success, false)
    assert.equal((await remove(credential)).success, false)
  }
})

test('sube una foto propia, persiste la ruta y sirve un WebP privado sin metadatos', async () => {
  const response = await upload(png)
  assert.equal(response.success, true, response.message)
  const url = response.user?.pic_user
  assert.ok(url)
  assert.match(url, /^\/api\/core\/storage\/avatars\/[0-9a-f-]{36}\.webp$/)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).picture, url)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: users[1] } })).picture, null)
  await access(join(directory, 'usuarios', userId, 'perfil', basename(url)))
  const image = await fetch(`${baseUrl}${url}`, { headers: { cookie: `talento_auth_token=${encodeURIComponent(token)}` } })
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/webp')
  assert.equal(image.headers.get('cache-control'), 'private, no-store')
  assert.equal(image.headers.get('x-content-type-options'), 'nosniff')
  const metadata = await sharp(Buffer.from(await image.arrayBuffer())).metadata()
  assert.equal(metadata.format, 'webp')
  assert.ok(metadata.width <= 512 && metadata.height <= 512)
  assert.equal(metadata.exif, undefined)
  assert.equal(metadata.xmp, undefined)
  const me: AuthResponse = await fetch(`${baseUrl}/api/core/auth/me`, { headers: { authorization: `Bearer ${token}` } }).then(result => result.json())
  assert.equal(me.user?.pic_user, url)
  const legacy = url.replace('/api/core/storage/avatars/', '/api/avatars/')
  await prisma.user.update({ where: { id: userId }, data: { picture: legacy } })
  try {
    const headers = { authorization: `Bearer ${token}` }
    const restored: AuthResponse = await fetch(`${baseUrl}/api/core/auth/me`, { headers }).then(r => r.json())
    assert.equal(restored.user?.pic_user, url)
    assert.equal((await fetch(baseUrl + url, { headers })).status, 200)
  }
  finally {
    await prisma.user.update({ where: { id: userId }, data: { picture: url } })
  }
  assert.equal((await fetch(`${baseUrl}${url}`)).status, 401)
  assert.equal((await fetch(`${baseUrl}${url}`, { headers: { authorization: `Bearer ${otherToken}` } })).status, 404)
  const adoption: AuthResponse = await fetch(`${baseUrl}/api/core/auth/update-profile`, {
    method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${otherToken}` }, body: JSON.stringify({ pic_user: url }),
  }).then(result => result.json())
  assert.equal(adoption.success, false)
})

test('rechaza archivos falsos, SVG, imágenes dañadas y archivos grandes sin cambiar la foto', async () => {
  const original = (await upload(png)).user?.pic_user
  assert.ok(original)
  const oversizedDimensions = await sharp({ create: { width: 4097, height: 4097, channels: 3, background: '#ffffff' } }).png().toBuffer()
  for (const [data, type] of [
    [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml'],
    [Buffer.from('<script>alert(1)</script>'), 'image/jpeg'],
    [png.subarray(0, 40), 'image/png'],
    [Buffer.alloc(PROFILE_PHOTO_MAX_BYTES + 1), 'image/png'],
    [Buffer.alloc(0), 'image/png'],
    [oversizedDimensions, 'image/png'],
  ] as const) assert.equal((await upload(data, type)).success, false)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).picture, original)
})

test('reemplaza y elimina las fotos anteriores, luego restaura las iniciales', async () => {
  const original = (await upload(png)).user?.pic_user
  assert.ok(original)
  const jpeg = await sharp(png).jpeg().toBuffer()
  const replacement = await upload(jpeg, 'image/jpeg')
  assert.equal(replacement.success, true, replacement.message)
  const jpegUrl = replacement.user?.pic_user
  assert.ok(jpegUrl)
  assert.notEqual(jpegUrl, original)
  await assert.rejects(access(join(directory, 'usuarios', userId, 'perfil', basename(original))), { code: 'ENOENT' })
  const webp = await upload(await sharp(png).webp().toBuffer(), 'image/webp')
  assert.equal(webp.success, true, webp.message)
  const url = webp.user?.pic_user
  assert.ok(url)
  await assert.rejects(access(join(directory, 'usuarios', userId, 'perfil', basename(jpegUrl))), { code: 'ENOENT' })
  const removed = await remove()
  assert.equal(removed.success, true, removed.message)
  assert.equal(removed.user?.pic_user, null)
  await assert.rejects(access(join(directory, 'usuarios', userId, 'perfil', basename(url))), { code: 'ENOENT' })
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).picture, null)
  assert.equal((await remove()).success, true)
})

test('limita también una subida enviada por fragmentos sin Content-Length', async () => {
  const response = await new Promise<AuthResponse>((resolveResponse, reject) => {
    const request = httpRequest(`${baseUrl}/api/core/auth/avatar`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'multipart/form-data; boundary=test-photo-limit' },
    }, (result) => {
      let body = ''
      result.setEncoding('utf8')
      result.on('data', chunk => body += chunk)
      result.on('end', () => {
        try { resolveResponse(JSON.parse(body)) }
        catch (error) { reject(error) }
      })
      result.on('error', reject)
    })
    request.on('error', reject)
    const chunk = Buffer.alloc(64 * 1024)
    for (let index = 0; index < 36; index++) request.write(chunk)
    request.end()
  })
  assert.equal(response.success, false)
  assert.match(response.message, /2 MB/)
})

test('quitar la foto mediante update-profile también limpia el archivo almacenado', async () => {
  const photo = await upload(png)
  assert.equal(photo.success, true, photo.message)
  const url = photo.user?.pic_user
  assert.ok(url)
  const result: AuthResponse = await fetch(`${baseUrl}/api/core/auth/update-profile`, {
    method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ pic_user: null }),
  }).then(response => response.json())
  assert.equal(result.success, true, result.message)
  assert.equal(result.user?.pic_user, null)
  await assert.rejects(access(join(directory, 'usuarios', userId, 'perfil', basename(url))), { code: 'ENOENT' })
})
