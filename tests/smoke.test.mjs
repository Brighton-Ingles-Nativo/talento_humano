import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io } from 'socket.io-client'

const baseUrl = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000'

test('Nuxt renderiza la portada de autenticación sin errores', async () => {
  const response = await fetch(baseUrl)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /Sistema de Autenticación/)
  assert.match(html, /href="\/login"/)
  assert.match(html, /<html[^>]*lang="es"/)
})

test('la API de Nuxt responde', async () => {
  const response = await fetch(`${baseUrl}/api/system/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('Prisma ejecuta una consulta real a PostgreSQL', async () => {
  const response = await fetch(`${baseUrl}/api/system/health/database`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

for (const transport of ['polling', 'websocket']) {
  test(`Socket.IO conecta y confirma un evento con ${transport}`, { timeout: 10000 }, async (context) => {
    const socket = io(baseUrl, {
      autoConnect: false,
      forceNew: true,
      reconnection: false,
      timeout: 5000,
      transports: [transport],
    })
    context.after(() => socket.disconnect())

    const connection = Promise.race([
      once(socket, 'connect'),
      once(socket, 'connect_error').then(([error]) => { throw error }),
    ])
    const ready = once(socket, 'system:ready')
    socket.connect()
    await connection

    const [payload] = await ready
    assert.ok(Number.isFinite(Date.parse(payload.connectedAt)))
    const pong = await socket.timeout(5000).emitWithAck('system:ping')
    assert.ok(Number.isFinite(Date.parse(pong.timestamp)))
    assert.equal(socket.io.engine.transport.name, transport)
  })
}

test('Socket.IO actualiza la conexión de polling a WebSocket', { timeout: 15000 }, async (context) => {
  const socket = io(baseUrl, {
    autoConnect: false,
    forceNew: true,
    reconnection: false,
    timeout: 5000,
    transports: ['polling', 'websocket'],
  })
  context.after(() => socket.disconnect())

  const connection = once(socket, 'connect')
  const failed = once(socket, 'connect_error').then(([error]) => { throw error })
  socket.connect()
  await Promise.race([connection, failed])

  if (socket.io.engine.transport.name !== 'websocket') {
    await once(socket.io.engine, 'upgrade')
  }
  assert.equal(socket.io.engine.transport.name, 'websocket')
})
