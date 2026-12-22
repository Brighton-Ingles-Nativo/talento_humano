import type { parseApplicant } from '#shared/utils/applications'

type Staff = { companyId: string, userId: string }
export type ApplicationInput =
  | { staff?: Staff, applicant: NonNullable<ReturnType<typeof parseApplicant>>, resume: Buffer, authorized: boolean }
  | { staff: Staff, sourceId: string }
