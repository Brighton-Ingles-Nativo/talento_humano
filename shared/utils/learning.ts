type Requirement = {
  enabled: boolean
  required: boolean
  minimum: number
  attempts: { score: number | null, submittedAt: string | null, gradedAt: string | null }[]
}

export function learningSummary(completions: (string | null | undefined)[], exams: Requirement[]) {
  const done = completions.filter(Boolean).length
  const percent = completions.length ? Math.floor(100 * done / completions.length) : 0
  const dates = completions.filter((d): d is string => !!d)
  const scores: number[] = []
  let missing = 0
  for (const exam of exams) {
    if (!exam.enabled) continue
    const grades = exam.attempts.flatMap(a => a.score === null ? [] : [a.score])
    if (grades.length) scores.push(Math.max(...grades))
    if (!exam.required) continue
    const firstPass = exam.attempts.flatMap(a => a.score !== null && a.score >= exam.minimum && a.submittedAt
      ? [a.gradedAt ?? a.submittedAt] : []).sort()[0]
    if (firstPass) dates.push(firstPass)
    else missing++
  }
  return {
    done, percent, missing,
    average: scores.length ? Math.round(100 * scores.reduce((s, v) => s + v, 0) / scores.length) / 100 : null,
    finished: percent === 100 && exams.some(e => e.enabled && e.required) && !missing ? dates.sort().at(-1) : undefined,
  }
}
