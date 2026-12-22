import { hrError, hrText } from '../../validation'
import { satisfaction, type SurveyItem } from '#shared/utils/communications'

export function question(input: SurveyItem): SurveyItem {
  const prompt = hrText(input?.prompt, 500)
  const type = input.type
  if (type === 'scale') return { prompt, type, options: satisfaction }
  if (type === 'text') return { prompt, type, options: [] }
  if (type !== 'choice' || !Array.isArray(input.options)) hrError('Tipo de pregunta inválido.')
  const options = input.options.map(o => hrText(o, 200))
  if (options.length < 2 || options.length > 20 || new Set(options).size !== options.length) hrError('Ingresa entre 2 y 20 alternativas distintas.')
  return { prompt, type, options }
}
