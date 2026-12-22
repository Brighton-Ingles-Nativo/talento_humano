import { usePrisma } from '../../../../utils/prisma'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { attendanceError } from '../validations/attendance'
import { uploadsDirectory } from '../../../../core/storage/uploads'

export async function getJustification(companyId: string, id: string) {
  const record = await usePrisma().attendanceRequest.findFirst({
    where: { id, contract: { employee: { companyId }, branch: { companyId } } },
    select: { path: true, contract: { select: { employeeId: true } } },
  })
  if (!record || record.path !== 'company/' + companyId + '/personal/' + record.contract.employeeId + '/asistencia/' + id + '.pdf') {
    attendanceError('Documento no disponible.', 404)
  }
  return readFile(join(uploadsDirectory, record.path))
}
