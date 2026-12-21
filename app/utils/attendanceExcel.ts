import { clockLabels, type ImportRow } from '../../shared/utils/attendance'

const columns = ['DNI', 'Fecha', ...clockLabels]
async function workbook() {
  const { default: ExcelJS } = await import('exceljs')
  return new ExcelJS.Workbook()
}
export async function attendanceTemplate() {
  const book = await workbook()
  const sheet = book.addWorksheet('Marcaciones')
  sheet.columns = columns.map((header, i) => ({ header, width: 23, style: { numFmt: i === 0 ? '@' : i === 1 ? 'dd/mm/yyyy' : 'hh:mm' } }))
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF155E75' } }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  const help = book.addWorksheet('Instrucciones')
  help.getColumn(1).width = 110
  for (const line of [
    'Registra una fila por DNI y jornada en la primera hoja. Conserva los encabezados.',
    'Fecha de inicio del turno en DD/MM/AAAA. Horas en HH:mm (24 horas). Deja vacías las horas no registradas.',
    'En turnos nocturnos, la salida de madrugada corresponde a la jornada del día anterior.',
    'Ejemplo    01234567    16/12/2026    08:00    13:00    14:00    17:00',
    'Para completar jornadas ya guardadas usa la corrección manual con motivo.',
  ]) help.addRow([line])
  return book.xlsx.writeBuffer()
}

export async function readAttendance(bytes: ArrayBuffer): Promise<ImportRow[]> {
  if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('El archivo supera los 5 MB.')
  const book = await workbook()
  await book.xlsx.load(bytes)
  const sheet = book.worksheets[0]
  const normalize = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (!sheet || columns.some((label, i) => normalize(sheet.getCell(1, i + 1).text) !== normalize(label))) {
    throw new Error('Usa los encabezados de la plantilla en la primera hoja.')
  }
  const rows: ImportRow[] = []
  sheet.eachRow((row, line) => {
    if (line === 1) return
    const values = columns.map((_, i) => {
      const value = row.getCell(i + 1).value
      if (value == null) return ''
      if (value instanceof Date) return i === 1 ? value.toISOString().slice(0, 10) : value.toISOString().slice(11, 16)
      if (typeof value === 'number') {
        if (i === 0) return String(value).padStart(8, '0')
        if (i === 1 && Number.isInteger(value) && value > 0 && value < 2958466) {
          return new Date((value - (book.properties.date1904 ? 24107 : 25569)) * 86400000).toISOString().slice(0, 10)
        }
        if (i > 1 && value >= 0 && value < 1) return new Date(Math.round(value * 86400) * 1000).toISOString().slice(11, 16)
      }
      if (typeof value !== 'string') throw new Error('Usa valores simples en la fila ' + line)
      const s = value.trim()
      if (i === 1) return s.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
      return i > 1 ? s.replace(/^(\d):/, '0$1:') : s
    })
    if (!values.some(Boolean)) return
    if (rows.length >= 2000) throw new Error('Importa hasta 2000 jornadas por archivo.')
    const [dni, date, arrival, breakStart, breakEnd, departure] = values as [string, string, string, string, string, string]
    rows.push({ line, dni, date, arrival, breakStart, breakEnd, departure })
  })
  if (!rows.length) throw new Error('El archivo no contiene marcaciones.')
  return rows
}
