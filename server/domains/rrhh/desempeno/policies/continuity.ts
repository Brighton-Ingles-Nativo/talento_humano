import { hrError } from '../../validation'
import type { ReviewDecision } from '../types/review'

export function resolveContinuity(review: ReviewDecision, requested: unknown, decision: string) {
  const continuity = requested || review.continuity || null
  if (continuity && continuity !== 'CONTINUA' && continuity !== 'NO_CONTINUA') hrError('Decisión de continuidad inválida.')
  if (review.continuity && review.continuity !== continuity) hrError('La decisión ya se registró.')
  if (decision && !review.decision && !continuity) hrError('Selecciona la decisión sobre la continuidad.')
  if (review.decision && decision !== review.decision) hrError('La decisión ya se registró.')
  return continuity
}
