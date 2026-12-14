import { io, type Socket } from 'socket.io-client'
import type { ClientToServerEvents, ServerToClientEvents } from '~~/shared/types/socket'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
    config.public.socketUrl || undefined,
    { path: '/socket.io/', autoConnect: false },
  )

  nuxtApp.hook('app:mounted', () => {
    socket.connect()
  })

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      socket.disconnect()
    })
  }

  return { provide: { socket } }
})
