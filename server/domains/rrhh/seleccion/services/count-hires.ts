import { countSelected } from '../repositories/count-hires'

export async function countHires(companyId: string) {
  const count = await countSelected(companyId)
  return { companyId, count }
}
