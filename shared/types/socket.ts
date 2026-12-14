export interface ServerToClientEvents {
  'system:ready': (payload: { connectedAt: string }) => void
}

export interface ClientToServerEvents {
  'system:ping': (acknowledge: (payload: { timestamp: string }) => void) => void
}
