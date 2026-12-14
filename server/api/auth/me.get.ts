import type { AuthResponse } from '#shared/types/auth'
import { getUserByToken } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  try {
    const authHeader = getHeader(event, 'authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        success: false,
        message: 'Token de autorización requerido'
      } as AuthResponse
    }

    const token = authHeader.substring(7) // Remover 'Bearer '
    const user = await getUserByToken(token)

    if (!user) {
      return {
        success: false,
        message: 'Token inválido o expirado'
      } as AuthResponse
    }

    return {
      success: true,
      message: 'Usuario autenticado',
      user
    } as AuthResponse

  } catch (error) {
    console.error('Error en verificación de usuario:', error)
    return {
      success: false,
      message: 'Error interno del servidor'
    } as AuthResponse
  }
})
