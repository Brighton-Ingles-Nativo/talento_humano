import { usePrisma } from '../../../../utils/prisma'
import { hrError } from '../../validation'
import type { LaborContext } from '../../personal/types/context'
import type { NoticeFile } from '#shared/utils/communications'

export async function getAttachment(context: LaborContext, id: string, query: Record<string, unknown>) {
  const { manager, employeeId, companyId } = context
  const post = await usePrisma().publication.findFirst({
    where: { id, kind: 'notice', companyId, ...(!manager && { start: { lte: new Date() }, recipients: { some: { employeeId } } }) },
  })
  const file = (post?.files as unknown as NoticeFile[] | undefined)?.find(f => f.id === query.file)
  if (!file) hrError('Archivo no disponible.', 404)
  return file
}
