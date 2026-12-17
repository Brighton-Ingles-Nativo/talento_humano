import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { attendanceContext, attendanceError } from '../../../utils/attendance'
import { organizationId } from '../../../utils/company'
import { uploadsDirectory } from '../../../utils/uploads'

export default defineEventHandler(async (event) => {
  const { companyId } = await attendanceContext(event)
  const id = organizationId(event)
  const record = await usePrisma().attendanceRequest.findFirst({
    where: { id, contract: { employee: { companyId }, branch: { companyId } } },
    select: { path: true, contract: { select: { employeeId: true } } },
  })
  if (!record || record.path !== 'company/' + companyId + '/personal/' + record.contract.employeeId + '/asistencia/' + id + '.pdf') {
    attendanceError('Documento no disponible.', 404)
  }
  setHeader(event, 'content-type', 'application/pdf')
  setHeader(event, 'content-disposition', 'attachment; filename="sustento.pdf"')
  return readFile(join(uploadsDirectory, record.path))
})
