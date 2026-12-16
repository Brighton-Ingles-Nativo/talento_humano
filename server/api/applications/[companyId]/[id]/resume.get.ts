import { applicationScope } from '../../../../utils/applications'
import { openingContext } from '../../../../utils/openings'
import { organizationId } from '../../../../utils/company'
import { readResume } from '../../../../utils/resume-storage'

export default defineEventHandler(async (event) => {
  const { companyId } = await openingContext(event)
  const id = organizationId(event)
  const application = await usePrisma().application.findFirst({
    where: { id, ...applicationScope(companyId) }, select: { resumePath: true },
  })
  if (!application) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', 'application/pdf')
  setHeader(event, 'Content-Disposition', 'attachment; filename="CV.pdf"')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  try {
    return await readResume(companyId, id, application.resumePath)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw createError({ statusCode: 404, message: 'CV no disponible.' })
    throw createError({ statusCode: 500, message: 'No se pudo leer el CV.' })
  }
})
