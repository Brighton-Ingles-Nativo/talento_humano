import type { NuxtApp } from '#app'
import type { AuthResponse, ChangePasswordRequest, LoginRequest, RegisterRequest, UpdateProfileRequest, User } from '#shared/types/auth'

type AuthContext = ReturnType<typeof createAuthContext>
const contexts = new WeakMap<NuxtApp, AuthContext>()

function tokenExpiration(value: string): number | null {
  try {
    const encoded = value.split('.')[1]
    if (!encoded) return null
    const payload: unknown = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload || typeof payload !== 'object' || !('exp' in payload) || typeof payload.exp !== 'number') return null
    const timestamp = payload.exp * 1000
    return Number.isFinite(timestamp) && !Number.isNaN(new Date(timestamp).getTime()) ? timestamp : null
  }
  catch {
    return null
  }
}

function createAuthContext() {
  const user = useState<User | null>('auth:user', () => null)
  const initialized = useState<boolean>('auth:initialized', () => false)
  const expiresAt = useState<number | null>('auth:expires-at', () => null)
  const token = useCookie<string | null>('talento_auth_token', {
    default: () => null,
    path: '/',
    sameSite: 'lax',
    secure: useRequestURL().protocol === 'https:',
    encode: value => encodeURIComponent(value ?? ''),
    decode: (value) => {
      try {
        return value ? decodeURIComponent(value) || null : null
      }
      catch {
        return null
      }
    },
    expires: () => expiresAt.value ? new Date(expiresAt.value) : undefined,
  })
  const isLoggedIn = computed(() => Boolean(token.value && user.value?.active))
  let initialization: Promise<void> | null = null
  let revision = 0

  if (token.value && !expiresAt.value) expiresAt.value = tokenExpiration(token.value)

  function clearSession() {
    revision++
    user.value = null
    token.value = null
    expiresAt.value = null
  }

  async function send(
    path: string,
    method: 'POST' | 'PUT' | 'DELETE',
    body?: LoginRequest | RegisterRequest | UpdateProfileRequest | ChangePasswordRequest | FormData,
    bearer?: string,
  ): Promise<AuthResponse> {
    try {
      return await $fetch<AuthResponse>(path, {
        method,
        body,
        headers: bearer ? { authorization: `Bearer ${bearer}` } : undefined,
      })
    }
    catch {
      return { success: false, message: 'Error de conexión' }
    }
  }

  async function verifyToken(): Promise<boolean> {
    const bearer = token.value
    const currentRevision = revision
    if (!bearer) {
      user.value = null
      return false
    }

    try {
      const response = await $fetch<AuthResponse>('/api/core/auth/me', {
        headers: { authorization: `Bearer ${bearer}` },
      })
      if (token.value !== bearer || revision !== currentRevision) return false
      if (response.success && response.user) {
        user.value = response.user
        return true
      }
      clearSession()
    }
    catch {
      // Se conserva la credencial para poder reintentar ante un fallo de red.
      if (token.value === bearer && revision === currentRevision) user.value = null
    }
    return false
  }

  function initAuth(): Promise<void> {
    if (initialized.value) return Promise.resolve()
    if (!initialization) {
      initialization = verifyToken().then(() => {
        initialized.value = true
      }).finally(() => {
        initialization = null
      })
    }
    return initialization
  }

  async function login(credentials: LoginRequest): Promise<AuthResponse> {
    const currentRevision = ++revision
    const response = await send('/api/core/auth/login', 'POST', credentials)
    if (currentRevision !== revision) return { success: false, message: 'La sesión cambió durante la solicitud' }
    if (response.success) {
      if (!response.user || !response.token) return { success: false, message: 'Respuesta de autenticación inválida' }
      expiresAt.value = tokenExpiration(response.token)
      token.value = response.token
      user.value = response.user
      initialized.value = true
    }
    return response
  }

  function register(data: RegisterRequest): Promise<AuthResponse> {
    return send('/api/core/auth/register', 'POST', data)
  }

  async function logout(): Promise<AuthResponse> {
    const bearer = token.value
    clearSession()
    initialized.value = true
    return bearer
      ? send('/api/core/auth/logout', 'POST', undefined, bearer)
      : { success: true, message: 'Logout exitoso' }
  }

  async function updateProfile(data: UpdateProfileRequest): Promise<AuthResponse> {
    const bearer = token.value
    const currentRevision = revision
    if (!bearer) return { success: false, message: 'Token de autorización requerido' }
    const response = await send('/api/core/auth/update-profile', 'PUT', data, bearer)
    if (response.success && response.user && token.value === bearer && revision === currentRevision) {
      user.value = response.user
    }
    return response
  }

  function changePassword(data: ChangePasswordRequest): Promise<AuthResponse> {
    const bearer = token.value
    return bearer
      ? send('/api/core/auth/change-password', 'PUT', data, bearer)
      : Promise.resolve({ success: false, message: 'Token de autorización requerido' })
  }

  async function updateProfilePhoto(file: File | null): Promise<AuthResponse> {
    const bearer = token.value
    const currentRevision = revision
    if (!bearer) return { success: false, message: 'Token de autorización requerido' }
    const form = file ? new FormData() : undefined
    if (file && form) form.append('file', file)
    const response = await send('/api/core/auth/avatar', file ? 'POST' : 'DELETE', form, bearer)
    if (response.success && response.user && token.value === bearer && revision === currentRevision) {
      user.value = response.user
    }
    return response
  }

  function hasRole(role: string): boolean {
    return isLoggedIn.value && user.value?.role?.name === role
  }

  function hasPermission(permission: string): boolean {
    return isLoggedIn.value && user.value?.role?.permissions[permission] === true
  }

  return { user, token, isLoggedIn, initAuth, verifyToken, login, register, logout, updateProfile, updateProfilePhoto, changePassword, hasRole, hasPermission }
}

export function useAuth(): AuthContext {
  const app = useNuxtApp()
  let context = contexts.get(app)
  if (!context) {
    context = createAuthContext()
    contexts.set(app, context)
  }
  return context
}
