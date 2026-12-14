import type { IncomingMessage } from 'node:http'
import { Server as Engine } from 'engine.io'
import { defineEventHandler } from 'h3'
import { Server } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/types/socket'

export default defineNitroPlugin((nitroApp) => {
  const engine = new Engine()
  const io = new Server<ClientToServerEvents, ServerToClientEvents>()
  io.bind(engine)

  io.on('connection', (socket) => {
    socket.emit('system:ready', { connectedAt: new Date().toISOString() })

    socket.on('system:ping', (acknowledge) => {
      if (typeof acknowledge === 'function') {
        acknowledge({ timestamp: new Date().toISOString() })
      }
    })
  })

  nitroApp.router.use('/socket.io/', defineEventHandler({
    handler(event) {
      engine.handleRequest(event.node.req, event.node.res)
      event._handled = true
    },
    websocket: {
      open(peer) {
        // Bridge oficial Socket.IO/Nitro: Engine.IO necesita la petición Node original.
        const request = (peer as unknown as {
          _internal: { nodeReq: IncomingMessage }
        })._internal.nodeReq

        // @ts-expect-error Engine.IO mantiene este método fuera de su API pública.
        engine.prepare(request)
        // @ts-expect-error Engine.IO mantiene este método fuera de su API pública.
        engine.onWebSocket(request, request.socket, peer.websocket)
      },
    },
  }))

  nitroApp.hooks.hook('close', () => new Promise<void>((resolve) => {
    io.close(() => resolve())
  }))
})
