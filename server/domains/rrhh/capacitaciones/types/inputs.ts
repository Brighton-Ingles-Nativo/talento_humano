export type SaveCourseInput = Record<string, unknown> & {
  id: string
  kind: string
  direction: number
}

export type SaveProgressInput = Record<string, unknown> & {
  action: string
}
