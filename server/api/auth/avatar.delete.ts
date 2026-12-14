import type { AuthResponse } from '#shared/types/auth'
import { getUserByToken } from '../../utils/auth'
import { serializeAuthUser } from '../../utils/auth-user'
import { persistUserProfile } from '../../utils/profile-photo'

export default defineEventHandler(async (event): Promise<AuthResponse> => {
  try {
    const authorization = getHeader(event, 'authorization')
    if (!authorization?.startsWith('Bearer ')) return { success: false, message: 'Token de autorización requerido' }
    const user = await getUserByToken(authorization.slice(7))
    if (!user) return { success: false, message: 'Token inválido o expirado' }

    const updated = await persistUserProfile(user.id, { picture: null })
    return { success: true, message: 'Foto de perfil eliminada', user: serializeAuthUser(updated) }
  }
  catch (error) {
    console.error('Error eliminando foto de perfil:', error)
    return { success: false, message: 'No se pudo eliminar la foto. Inténtalo de nuevo.' }
  }
})
