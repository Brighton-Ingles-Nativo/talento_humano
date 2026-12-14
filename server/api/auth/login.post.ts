import { randomUUID } from 'node:crypto'
import type { AuthResponse, JWTPayload } from '#shared/types/auth'
import { cleanExpiredSessions, createUserSession, generateToken, getClientIPAddress, hashToken, verifyPassword } from '../../utils/auth'
import { authPermissions, authUserSelect, serializeAuthUser } from '../../utils/auth-user'
import { isAuthBody, isAuthString } from '../../utils/auth-validation'
import { usePrisma } from '../../utils/prisma'

export default defineEventHandler(async (event): Promise<AuthResponse> => {
  try {
    const body = await readBody<unknown>(event)
    if (!isAuthBody(body)
      || !isAuthString(body.username, 254)
      || typeof body.password !== 'string'
      || !body.password
      || (body.rememberMe !== undefined && typeof body.rememberMe !== 'boolean')) {
      return { success: false, message: 'Usuario y contraseña son obligatorios' }
    }

    await cleanExpiredSessions()
    const identity = body.username.trim().toLowerCase()
    const user = await usePrisma().user.findFirst({
      where: { active: true, OR: [{ username: identity }, { email: identity }] },
      select: { ...authUserSelect, passwordHash: true },
    })
    if (!user || !await verifyPassword(body.password, user.passwordHash)) {
      return { success: false, message: 'Credenciales inválidas' }
    }

    const rememberMe = body.rememberMe === true
    const sessionId = randomUUID()
    const payload: JWTPayload = {
      userId: user.id,
      username: user.username,
      email: user.email,
      roleId: user.roleId,
      permissions: authPermissions(user.role.permissions),
      sessionId,
    }
    const token = generateToken(payload, rememberMe)
    await createUserSession(
      user.id,
      hashToken(token),
      rememberMe,
      getClientIPAddress(event),
      getHeader(event, 'user-agent'),
      sessionId,
    )
    return {
      success: true,
      message: 'Login exitoso',
      user: serializeAuthUser(user),
      token,
    }
  }
  catch (error) {
    console.error('Error en login:', error)
    return { success: false, message: 'Error interno del servidor' }
  }
})
