import type { ImportRow } from '#shared/utils/attendance'

export type SaveAttendanceInput = Record<string, unknown> & {
  action: string
  rows: ImportRow[]
  version: number
}

export type SavePeriodInput = Record<string, unknown> & {
  id: string
}

export type SaveSalaryInput = Record<string, unknown> & {
  id: string
}

export type SaveScheduleInput = Record<string, unknown> & {
  id: string
  start: string
  end: string
  breakMinutes: number
  ids: string[]
  branchId: string
  area: string
  scheduleId: string | null
  shiftId: string | null
}

export type SaveTimesheetInput = Record<string, unknown> & {
  action: string
  id: string
  date: string
  frequency: string
}
