import { usePrisma } from '../../../../utils/prisma'
import { hrError } from '../../validation'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import type { LaborContext } from '../types/context'
import { uploadsDirectory } from '../../../../core/storage/uploads'

export async function getDocument(context: LaborContext, id: string, query: Record<string, unknown>) {
  const { manager, employeeId, companyId } = context
  const doc = await usePrisma().laborDocument.findFirst({
    where: { id, contract: { employee: { companyId }, ...(!manager && { employeeId }) } },
    include: { contract: { select: { employeeId: true } } },
  })
  const path = query.signed === '1' ? doc?.signedPath : doc?.path
  if (!doc || !path) hrError('Documento no disponible.', 404)
  const file = await open(join(uploadsDirectory, path), 'r')
  try {
    if (!(manager && query.view === 'gestion') && employeeId === doc.contract.employeeId && doc.kind === 'BOLETA' && !doc.receivedAt) {
      await usePrisma().laborDocument.updateMany({ where: { id: doc.id, receivedAt: null }, data: { receivedAt: new Date() } })
    }
    return file
  }
  catch (error) {
    await file.close()
    throw error
  }
}
