import { createHash, randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import type { JWTPayload, User } from '#shared/types/auth'
import { useRuntimeConfig } from '#imports'
import bcryptjs from 'bcryptjs'
import { getRequestIP } from 'h3'
import jwt from 'jsonwebtoken'
import { authUserSelect, serializeAuthUser } from '../users/auth-user'
import { usePrisma } from '../../utils/prisma'

const SALT_ROUNDS = 12

export async function hashPassword(password: string): Promise<string> {
  if (bcryptjs.truncates(password)) throw new Error('La contraseña no debe superar 72 bytes')
  return bcryptjs.hash(password, SALT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (bcryptjs.truncates(password)) return false
  return bcryptjs.compare(password, hash)
}

function sessionLifetimeSeconds(rememberMe: boolean): number {
  const config = useRuntimeConfig()
  const duration = rememberMe ? config.jwtRememberExpiresIn : config.jwtExpiresIn
  const match = /^(\d+)([smhd])$/.exec(String(duration))
  if (!match) throw new Error('La duración JWT debe expresarse en segundos, minutos, horas o días')
  const seconds = Number(match[1]) * ({ s: 1, m: 60, h: 3600, d: 86400 }[match[2]!] ?? 0)
  if (!Number.isSafeInteger(seconds) || seconds <= 0) throw new Error('Duración JWT inválida')
  return seconds
}

function jwtSecret(): string {
  const secret = useRuntimeConfig().jwtSecret
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('Configura NUXT_JWT_SECRET con un secreto de al menos 32 bytes')
  }
  return secret
}

export function generateToken(payload: JWTPayload, rememberMe = false): string {
  return jwt.sign(payload, jwtSecret(), {
    algorithm: 'HS256',
    expiresIn: sessionLifetimeSeconds(rememberMe),
  })
}

export function verifyToken(token: string): JWTPayload | null {
  const secret = jwtSecret()
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
    if (typeof payload === 'string') return null
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (typeof payload.userId !== 'string' || !uuid.test(payload.userId)
      || typeof payload.sessionId !== 'string' || !uuid.test(payload.sessionId)
      || typeof payload.username !== 'string'
      || typeof payload.email !== 'string'
      || typeof payload.roleId !== 'string'
      || !payload.permissions || typeof payload.permissions !== 'object'
      || Array.isArray(payload.permissions)
      || !Object.values(payload.permissions).every(value => typeof value === 'boolean')
      || typeof payload.exp !== 'number') return null

    return payload as JWTPayload
  }
  catch {
    return null
  }
}

export async function createUserSession(
  userId: string,
  tokenHash: string,
  rememberMe: boolean,
  ipAddress?: string,
  userAgent?: string,
  providedSessionId?: string,
): Promise<string> {
  const session = await usePrisma().userSession.create({
    data: {
      id: providedSessionId ?? randomUUID(),
      userId,
      tokenHash,
      rememberMe,
      ipAddress,
      userAgent,
      expiresAt: new Date((Math.floor(Date.now() / 1000) + sessionLifetimeSeconds(rememberMe)) * 1000),
    },
    select: { id: true },
  })
  return session.id
}

export async function getUserByToken(token: string): Promise<User | null> {
  const payload = verifyToken(token)
  if (!payload) return null

  const session = await usePrisma().userSession.findFirst({
    where: {
      id: payload.sessionId,
      userId: payload.userId,
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date() },
      user: { active: true },
    },
    select: { user: { select: authUserSelect } },
  })
  return session ? serializeAuthUser(session.user) : null
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await usePrisma().userSession.deleteMany({ where: { id: sessionId } })
}

export async function cleanExpiredSessions(): Promise<void> {
  await usePrisma().userSession.deleteMany({ where: { expiresAt: { lte: new Date() } } })
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function getClientIPAddress(event: H3Event): string | undefined {
  return getRequestIP(event)
}
