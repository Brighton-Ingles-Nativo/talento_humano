export type ReviewQuestion = { competency: string, prompt: string, weight: number }
export type ReviewScores = { selfWeight: number, selfScores: number[], managerScores: number[] }

export function reviewResult(questions: ReviewQuestion[], review: ReviewScores) {
  const { selfWeight, selfScores, managerScores } = review
  if (!questions.length || (selfWeight > 0 && selfScores.length !== questions.length)
    || (selfWeight < 100 && managerScores.length !== questions.length)) return null
  const categories = new Map<string, { points: number, weight: number }>()
  let total = 0
  let weight = 0
  const round = (n: number) => Math.round(n * 100) / 100
  const values = questions.map((q, i) => {
    const score = ((selfScores[i] ?? 0) * selfWeight + (managerScores[i] ?? 0) * (100 - selfWeight)) / 100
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
