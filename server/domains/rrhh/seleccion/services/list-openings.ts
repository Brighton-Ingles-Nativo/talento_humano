import { loadOpenings } from '../repositories/list-openings'

export async function listOpenings(companyId: string) {
  const [branches, openings] = await loadOpenings(companyId)
  return { companyId, branches, openings }
}
