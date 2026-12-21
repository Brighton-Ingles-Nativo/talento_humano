export type SurveyItem = { prompt: string, type: 'scale' | 'choice' | 'text', options: string[] }
export type NoticeFile = { id: string, name: string }
export const priorities = ['Normal', 'Importante', 'Urgente']
export const satisfaction = ['Muy insatisfecho', 'Insatisfecho', 'Neutral', 'Satisfecho', 'Muy satisfecho']
