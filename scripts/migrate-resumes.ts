import 'dotenv/config'
import pg from 'pg'
import { resumeRelativePath } from '../server/core/storage/uploads'
import { readResume, storeResume } from '../server/domains/rrhh/seleccion/services/resume-storage'

const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
try {
  const columns = await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'applications'")
  if (columns.rows.some(row => row.column_name === 'resume')) {
    await db.query('BEGIN')
    await db.query('LOCK TABLE applications IN SHARE ROW EXCLUSIVE MODE')
    await db.query('ALTER TABLE applications ADD COLUMN IF NOT EXISTS resume_path TEXT')
    const ids = await db.query('SELECT a.id, c.company_id FROM applications a JOIN candidates c ON c.id = a.candidate_id')
    let total = 0
    for (const { id, company_id: companyId } of ids.rows) {
      const result = await db.query<{ resume: Buffer }>('SELECT resume FROM applications WHERE id = $1', [id])
      const bytes = result.rows[0]!.resume
      const path = resumeRelativePath(companyId, id)
      try {
        await storeResume(companyId, id, bytes)
      }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      }
      if (!(await readResume(companyId, id, path)).equals(bytes)) throw new Error('El archivo no coincide con el original. Se conserva el binario.')
      await db.query('UPDATE applications SET resume_path = $1 WHERE id = $2', [path, id])
      total += bytes.length
    }
    await db.query('ALTER TABLE applications ALTER COLUMN resume_path SET NOT NULL, DROP COLUMN resume')
    await db.query('COMMIT')
    console.log('CV migrados y verificados byte a byte:', ids.rows.length, 'Bytes:', total)
  }
  else if (columns.rows.length) {
    const files = await db.query('SELECT a.id, a.resume_path, c.company_id FROM applications a JOIN candidates c ON c.id = a.candidate_id')
    let total = 0
    for (const row of files.rows) total += (await readResume(row.company_id, row.id, row.resume_path)).length
    console.log('CV almacenados y legibles:', files.rows.length, 'Bytes:', total)
  }
}
catch (error) {
  await db.query('ROLLBACK')
  throw error
}
finally {
  await db.end()
}
