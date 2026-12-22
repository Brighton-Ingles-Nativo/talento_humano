import { getUserByToken } from '../../../../core/auth/auth'
import { getAvatar } from '../../../../core/storage/get-avatar'

export default defineEventHandler(async (event) => {
  const authorization = getHeader(event, 'authorization')
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : getCookie(event, 'talento_auth_token')
  const user = token ? await getUserByToken(token) : null
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Autenticación requerida' })

  const url = `/api/core/storage/avatars/${getRouterParam(event, 'filename') || ''}`
  const result = await getAvatar(user.id, user.pic_user, url)
  setHeaders(event, { 'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' })
  return result
})
