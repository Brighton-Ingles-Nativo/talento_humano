import type { AuthResponse } from '#shared/types/auth'
import type { Prisma } from '../../generated/prisma/client'
import { getUserByToken } from '../../utils/auth'
import { serializeAuthUser } from '../../utils/auth-user'
import { isAuthBody, isAuthEmail, isAuthString, isDuplicateAuthRecord } from '../../utils/auth-validation'
import { usePrisma } from '../../utils/prisma'
import { persistUserProfile } from '../../utils/profile-photo'

export default defineEventHandler(async (event): Promise<AuthResponse> => {
  try {
    const authHeader = getHeader(event, 'authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return { success: false, message: 'Token de autorización requerido' }
    }
    const currentUser = await getUserByToken(authHeader.slice(7))
    if (!currentUser) {
      return { success: false, message: 'Token inválido o expirado' }
    }

    const body = await readBody<unknown>(event)
    if (!isAuthBody(body)) {
      return { success: false, message: 'Debe proporcionar al menos un campo para actualizar' }
    }
    const data: Prisma.UserUpdateInput = {}
    if (body.username !== undefined) {
      if (!isAuthString(body.username, 100)) {
        return { success: false, message: 'Nombre de usuario inválido' }
      }
      data.username = body.username.trim().toLowerCase()
    }
    if (body.email !== undefined) {
      if (!isAuthString(body.email, 254) || !isAuthEmail(body.email.trim())) {
        return { success: false, message: 'Formato de email inválido' }
      }
      data.email = body.email.trim().toLowerCase()
    }
    if (body.name !== undefined) {
      if (!isAuthString(body.name, 200)) {
        return { success: false, message: 'Nombre inválido' }
      }
      data.name = body.name.trim()
    }
    if (body.pic_user !== undefined) {
      if (body.pic_user !== null && typeof body.pic_user !== 'string') {
        return { success: false, message: 'Imagen de perfil inválida' }
      }
      if (typeof body.pic_user === 'string' && body.pic_user && body.pic_user !== currentUser.pic_user) {
        try {
          const url = new URL(body.pic_user)
          if (!['http:', 'https:'].includes(url.protocol) || body.pic_user.length > 2048) throw new Error('URL inválida')
        }
        catch {
          return { success: false, message: 'Sube una imagen JPG, PNG o WebP desde tu perfil' }
        }
      }
      data.picture = body.pic_user || null
    }
    if (Object.keys(data).length === 0) {
      return { success: false, message: 'Debe proporcionar al menos un campo para actualizar' }
    }

    const prisma = usePrisma()
    const identities: Prisma.UserWhereInput[] = []
    if (typeof data.username === 'string') identities.push({ username: data.username })
    if (typeof data.email === 'string') identities.push({ email: data.email })
    if (identities.length > 0 && await prisma.user.findFirst({
      where: { id: { not: currentUser.id }, OR: identities },
      select: { id: true },
    })) {
      return { success: false, message: 'El usuario o email ya existe' }
    }

    const user = await persistUserProfile(currentUser.id, data)
    return { success: true, message: 'Perfil actualizado exitosamente', user: serializeAuthUser(user) }
  }
  catch (error) {
    if (isDuplicateAuthRecord(error)) {
      return { success: false, message: 'El usuario o email ya existe' }
    }
    console.error('Error actualizando perfil:', error)
    return { success: false, message: 'Error interno del servidor' }
  }
})
