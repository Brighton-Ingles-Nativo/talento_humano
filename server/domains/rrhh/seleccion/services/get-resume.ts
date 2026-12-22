import { usePrisma } from '../../../../utils/prisma'
import { applicationScope } from '../policies/application-scope'
import { readResume } from './resume-storage'

export async function getResume(companyId: string, id: string) {
  const application = await usePrisma().application.findFirst({
    where: { id, ...applicationScope(companyId) }, select: { resumePath: true },
  })
  if (!application) throw createError({ statusCode: 404 })
  try {
    return await readResume(companyId, id, application.resumePath)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw createError({ statusCode: 404, message: 'CV no disponible.' })
    throw createError({ statusCode: 500, message: 'No se pudo leer el CV.' })
  }
}
