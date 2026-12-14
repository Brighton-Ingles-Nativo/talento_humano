import type { AuthResponse } from '#shared/types/auth'
import { getUserByToken, hashPassword, verifyPassword } from '../../utils/auth'
import { isAuthBody } from '../../utils/auth-validation'
import { usePrisma } from '../../utils/prisma'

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
    if (!isAuthBody(body)
      || typeof body.currentPassword !== 'string' || !body.currentPassword
      || typeof body.newPassword !== 'string' || !body.newPassword
      || typeof body.confirmPassword !== 'string' || !body.confirmPassword) {
      return { success: false, message: 'Todos los campos son obligatorios' }
    }
    if (body.newPassword !== body.confirmPassword) {
      return { success: false, message: 'Las nuevas contraseñas no coinciden' }
    }
    if (body.newPassword.length < 6) {
      return { success: false, message: 'La nueva contraseña debe tener al menos 6 caracteres' }
    }
    if (Buffer.byteLength(body.newPassword, 'utf8') > 72) {
      return { success: false, message: 'La contraseña no debe superar 72 bytes' }
    }

    const prisma = usePrisma()
    const user = await prisma.user.findUnique({
      where: { id: currentUser.id },
      select: { passwordHash: true },
    })
    if (!user) {
      return { success: false, message: 'Usuario no encontrado' }
    }
    if (!await verifyPassword(body.currentPassword, user.passwordHash)) {
      return { success: false, message: 'La contraseña actual es incorrecta' }
    }
    if (await verifyPassword(body.newPassword, user.passwordHash)) {
      return { success: false, message: 'La nueva contraseña debe ser diferente a la actual' }
    }

    const updated = await prisma.user.updateMany({
      where: { id: currentUser.id, passwordHash: user.passwordHash },
      data: { passwordHash: await hashPassword(body.newPassword) },
    })
    if (updated.count !== 1) {
      return { success: false, message: 'La contraseña cambió durante la solicitud. Inténtalo nuevamente.' }
    }
    return { success: true, message: 'Contraseña actualizada exitosamente' }
  }
  catch (error) {
    console.error('Error cambiando contraseña:', error)
    return { success: false, message: 'Error interno del servidor' }
  }
})
