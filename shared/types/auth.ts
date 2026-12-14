export interface User {
  id: string
  username: string
  email: string
  name: string
  pic_user?: string | null
  active: boolean
  email_verified: boolean
  role_id: string
  created_at: string
  updated_at: string
  role?: Role
}

export interface Role {
  id: string
  name: string
  permissions: Record<string, boolean>
  created_at: string
}

export interface UserSession {
  id: string
  user_id: string
  token_hash: string
  expires_at: Date
  remember_me: boolean
  created_at: Date
  ip_address?: string
  user_agent?: string
}

export interface LoginRequest {
  username: string
  password: string
  rememberMe?: boolean
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  name: string
  /** El registro público asigna siempre el rol user; este campo no concede permisos. */
  role_id?: string
}

export interface UpdateProfileRequest {
  username?: string
  email?: string
  name?: string
  pic_user?: string | null
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface AuthResponse {
  success: boolean
  message: string
  user?: User
  token?: string
}

export interface JWTPayload {
  userId: string
  username: string
  email: string
  roleId: string
  permissions: Record<string, boolean>
  sessionId: string
  iat?: number
  exp?: number
}
