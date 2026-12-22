import { usePrisma } from '../../../utils/prisma'

export default defineEventHandler(async () => {
  try {
    await usePrisma().$queryRaw`SELECT 1`
    return { status: 'ok' as const }
  }
  catch {
    throw createError({ statusCode: 503, statusMessage: 'Database unavailable' })
  }
})
