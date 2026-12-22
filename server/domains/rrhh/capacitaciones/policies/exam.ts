import { hrError } from '../../validation'

type ExamState = { enabled: boolean, _count: { attempts: number } }

export function requireEditableExam(exam: ExamState, operation: 'editar' | 'eliminar') {
  if (!exam.enabled && !exam._count.attempts) return
  hrError(operation === 'editar' ? 'Solo se editan evaluaciones inactivas sin intentos.' : 'Solo se eliminan evaluaciones inactivas sin intentos.')
}
