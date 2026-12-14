import type { OrganizationErrors } from '#shared/utils/company-validation'

export function useOrganizationRequest() {
  const { token } = useAuth()
  const busy = ref(false)
  const errors = ref<OrganizationErrors>({})
  const message = ref('')

  async function save<T>(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: Record<string, unknown> | FormData): Promise<T | null> {
    if (busy.value) return null
    busy.value = true
    errors.value = {}
    message.value = ''
    try {
      return await $fetch<T>(url, { method, body, headers: { authorization: `Bearer ${token.value}` } })
    }
    catch (error: unknown) {
      const response = error as { data?: { message?: string, statusMessage?: string, data?: { errors?: OrganizationErrors } } }
      errors.value = response.data?.data?.errors ?? {}
      message.value = response.data?.message ?? response.data?.statusMessage ?? 'No se pudo guardar. Revisa tu conexión e inténtalo nuevamente.'
      return null
    }
    finally { busy.value = false }
  }

  return { busy, errors, message, save }
}
