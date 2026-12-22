import type { Server } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from '../../../shared/types/socket'

export function registerSystemEvents(io: Server<ClientToServerEvents, ServerToClientEvents>) {
  io.on('connection', (socket) => {
    socket.emit('system:ready', { connectedAt: new Date().toISOString() })

    socket.on('system:ping', (acknowledge) => {
      if (typeof acknowledge === 'function') {
        acknowledge({ timestamp: new Date().toISOString() })
      }
    })
  })
}
