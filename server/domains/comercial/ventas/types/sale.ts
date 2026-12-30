import type { areaSession } from '../../../../core/auth/area'
export type Scope = Awaited<ReturnType<typeof areaSession>>
export type Terms = { total: number, initial: number, installments: number, months: number, firstDue: Date | null }
