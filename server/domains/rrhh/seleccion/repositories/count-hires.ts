import { usePrisma } from '../../../../utils/prisma'
import { applicationScope } from '../policies/application-scope'

export function countSelected(companyId: string) {
  return usePrisma().application.count({
    where: { ...applicationScope(companyId), status: 'SELECCIONADA' },
  })
}
