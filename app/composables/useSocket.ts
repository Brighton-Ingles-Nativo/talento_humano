export function useSocket() {
  if (import.meta.server) {
    return null
  }

  return useNuxtApp().$socket
}
