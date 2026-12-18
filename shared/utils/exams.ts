export function examType(options: string[]) {
  return !options.length ? 'Desarrollo' : options.length === 2 && options[0] === 'Verdadero' && options[1] === 'Falso' ? 'Verdadero / falso' : 'Alternativas'
}

export function gradeExam(items: { weight: number, question: { correct: number | null } }[], answers: string[], manual: number[] = []) {
  const marks = items.map(({ question }, i) => {
    if (!answers[i]?.trim()) return 0
    if (question.correct !== null) return answers[i] === String(question.correct) ? 100 : 0
    const mark = manual[i]
    return typeof mark === 'number' && Number.isInteger(mark) && mark >= 0 && mark <= 100 ? mark : -1
  })
  const total = items.reduce((s, item) => s + item.weight, 0)
  const points = items.reduce((s, item, i) => s + item.weight * marks[i]!, 0)
  return { marks, score: marks.includes(-1) || !total ? null : Math.round(points * 100 / total) / 100 }
}

export function attemptState(attempt: { submittedAt: unknown, expiresAt: string | Date, score: number | null }, minimum: number) {
  if (!attempt.submittedAt) return new Date(attempt.expiresAt).getTime() <= Date.now() ? 'Vencido' : 'En curso'
  return attempt.score === null ? 'Por calificar' : attempt.score >= minimum ? 'Aprobado' : 'Desaprobado'
}
