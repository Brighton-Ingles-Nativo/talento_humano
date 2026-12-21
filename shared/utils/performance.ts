export type ReviewQuestion = { competency: string, prompt: string, weight: number }
export type ReviewScores = { selfWeight: number, selfScores: number[], managerScores: number[], upward?: { scores: number[] }[] }

export function reviewResult(questions: ReviewQuestion[], review: ReviewScores) {
  let { selfWeight, managerScores } = review
  const { selfScores, upward } = review
  if (upward?.length) {
    if (upward.some(answer => answer.scores.length !== questions.length)) return null
    managerScores = questions.map((_, i) => upward.reduce((sum, a) => sum + a.scores[i]!, 0) / upward.length)
    selfWeight = 0
  }
  if (!questions.length || (selfWeight > 0 && selfScores.length !== questions.length)
    || (selfWeight < 100 && managerScores.length !== questions.length)) return null
  const categories = new Map<string, { points: number, weight: number }>()
  let total = 0
  let weight = 0
  const round = (n: number) => Math.round(n * 100) / 100
  const values = questions.map((q, i) => {
    const score = 20 * ((selfScores[i] ?? 0) * selfWeight + (managerScores[i] ?? 0) * (100 - selfWeight)) / 100
    const group = categories.get(q.competency) ?? { points: 0, weight: 0 }
    total += score * q.weight
    weight += q.weight
    group.points += score * q.weight
    group.weight += q.weight
    categories.set(q.competency, group)
    return round(score)
  })
  return {
    score: round(total / weight), values,
    competencies: Array.from(categories, ([name, c]) => ({ name, score: round(c.points / c.weight) })),
  }
}
