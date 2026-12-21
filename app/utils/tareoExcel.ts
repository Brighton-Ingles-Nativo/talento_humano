import type { TimesheetIssue, TimesheetRow } from '#shared/utils/tareo'

export async function exportTareo(rows: TimesheetRow[], issues: TimesheetIssue[], period: string, status: string, company: string) {
  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  const summary = book.addWorksheet('Consolidado')
  const detail = book.addWorksheet('Incidencias')
  for (const sheet of [summary, detail]) {
    sheet.addRow([company, period, status])
    sheet.getRow(1).font = { bold: true }
    sheet.views = [{ state: 'frozen', ySplit: 2, xSplit: 2 }]
  }
  summary.addRow(['Trabajador', 'DNI', 'Sede', 'Área', 'Cargo', 'Días trabajados', 'Horas ordinarias', 'Extras aprobadas',
    'Faltas', 'Tardanzas', 'Minutos tarde', 'Permisos', 'Vacaciones', 'Descansos médicos', 'Feriados', 'No laborables', 'Descansos'])
  for (const r of rows) {
    const line = summary.addRow([r.name, r.dni, r.branch, r.area, r.position, r.days, r.ordinary / 1440, r.extra / 1440,
      r.absent, r.late, r.lateMinutes, r.permits, r.vacations ?? 0, r.medical, r.holidays, r.nonWorking, r.rest])
    for (const col of [7, 8]) line.getCell(col).numFmt = '[h]:mm'
  }
  detail.addRow(['Trabajador', 'Fecha', 'Incidencia', 'Estado'])
  for (const i of issues) detail.addRow([i.name, i.date, i.message, i.resolved ? i.decision : 'Pendiente'])
  for (const sheet of [summary, detail]) {
    sheet.columns.forEach((column, i) => { column.width = i === 0 ? 38 : i === 1 ? 28 : i === 2 ? 48 : 24 })
    const header = sheet.getRow(2)
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF155E75' } }
    sheet.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: sheet.columnCount } }
  }
  return book.xlsx.writeBuffer()
}
