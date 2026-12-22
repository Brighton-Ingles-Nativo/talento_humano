import type { laborContext } from '../policies/labor'

export type LaborContext = Awaited<ReturnType<typeof laborContext>>
