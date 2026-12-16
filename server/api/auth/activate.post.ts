import { hashPassword, hashToken } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const body = await readBody(event)
  if (typeof body?.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)
    || typeof body.password !== 'string' || body.password.length < 8 || Buffer.byteLength(body.password) > 72) {
    throw createError({ statusCode: 400, message: 'Revisa el enlace y la contraseña.' })
  }
  const db = usePrisma()
  const where = { activationHash: hashToken(body.token), activationUntil: { gt: new Date() }, active: true }
  const account = await db.user.findFirst({ where, select: { id: true } })
  if (!account) throw createError({ statusCode: 410, message: 'Enlace vencido o ya utilizado.' })
  const result = await db.user.updateMany({
    where: { ...where, id: account.id },
    data: { passwordHash: await hashPassword(body.password), activationHash: null, activationUntil: null },
  })
  if (!result.count) throw createError({ statusCode: 410, message: 'Enlace vencido o ya utilizado.' })
  return { success: true }
})
