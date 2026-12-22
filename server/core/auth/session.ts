import type { H3Event } from 'h3'
import { createError, getCookie, getHeader, setHeader } from 'h3'
import { getUserByToken } from './auth'

export async function requireCompanySession(event: H3Event, allowImageCookie = false) {
  setHeader(event, 'cache-control', 'private, no-store')
  const header = getHeader(event, 'authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : allowImageCookie ? getCookie(event, 'talento_auth_token') : undefined
  const user = token ? await getUserByToken(token) : null
  if (!user) throw createError({ statusCode: 401, message: 'Inicia sesión para gestionar las empresas.' })
  return user
}
