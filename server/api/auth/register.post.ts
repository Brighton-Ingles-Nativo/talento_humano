import type { AuthResponse } from '#shared/types/auth'
import { hashPassword } from '../../utils/auth'
import { authUserSelect, serializeAuthUser } from '../../utils/auth-user'
import { isAuthBody, isAuthEmail, isAuthString, isDuplicateAuthRecord } from '../../utils/auth-validation'
import { usePrisma } from '../../utils/prisma'

export default defineEventHandler(async (event): Promise<AuthResponse> => {
  try {
    const body = await readBody<unknown>(event)
    if (!isAuthBody(body)
      || !isAuthString(body.username, 100)
      || !isAuthString(body.email, 254)
      || !isAuthString(body.name, 200)
      || typeof body.password !== 'string'
      || !body.password) {
      return { success: false, message: 'Todos los campos son obligatorios' }
    }
    if (!isAuthEmail(body.email.trim())) {
      return { success: false, message: 'Formato de email inválido' }
    }
    if (body.password.length < 6) {
      return { success: false, message: 'La contraseña debe tener al menos 6 caracteres' }
    }
    if (Buffer.byteLength(body.password, 'utf8') > 72) {
      return { success: false, message: 'La contraseña no debe superar 72 bytes' }
    }

    const prisma = usePrisma()
    const username = body.username.trim().toLowerCase()
    const email = body.email.trim().toLowerCase()
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { id: true },
    })
    if (existingUser) {
      return { success: false, message: 'El usuario o email ya existe' }
    }
    const defaultRole = await prisma.role.findUnique({ where: { name: 'user' } })
    if (!defaultRole) {
      return { success: false, message: 'Error de configuración: rol por defecto no encontrado' }
    }

    const user = await prisma.user.create({
      data: {
        username,
        email,
        name: body.name.trim(),
        passwordHash: await hashPassword(body.password),
        // El registro público siempre utiliza el rol básico.
        roleId: defaultRole.id,
      },
      select: authUserSelect,
    })
    return {
      success: true,
      message: 'Usuario registrado exitosamente',
      user: serializeAuthUser(user),
    }
  }
  catch (error) {
    if (isDuplicateAuthRecord(error)) {
      return { success: false, message: 'El usuario o email ya existe' }
    }
    console.error('Error en registro:', error)
    return { success: false, message: 'Error interno del servidor' }
  }
})
