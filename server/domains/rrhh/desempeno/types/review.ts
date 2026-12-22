import type { hrContext } from '../../context'

export type ReviewContext = Awaited<ReturnType<typeof hrContext>>
export type ReviewDecision = { continuity: string | null, decision: string | null }
