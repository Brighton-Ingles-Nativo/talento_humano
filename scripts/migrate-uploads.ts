import 'dotenv/config'
import { mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import pg from 'pg'
import { logoFile, logoRelativePath, profileDirectory, resumeRelativePath, uploadsDirectory } from '../server/core/storage/uploads'

const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
const originals: [string, string][] = []

async function saveVerified(destination: string, bytes: Buffer) {
  await mkdir(dirname(destination), { recursive: true, mode: 0o700 })
  try {
    await writeFile(destination, bytes, { flag: 'wx', mode: 0o600, flush: true })
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  if (!(await readFile(destination)).equals(bytes)) throw new Error('El archivo de destino no coincide con el original.')
}

async function relocate(name: string, destination: string, legacy?: string) {
  if (!/^(logo-)?[a-f0-9-]{36}\.(pdf|webp)$/i.test(name)) throw new Error('Nombre de origen inválido.')
  for (const directory of [uploadsDirectory, legacy]) {
    if (!directory) continue
    const source = resolve(directory, name)
    let bytes: Buffer
    try {
      bytes = await readFile(source)
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      continue
    }
    await saveVerified(destination, bytes)
    if (await realpath(source) !== await realpath(destination)) originals.push([source, destination])
    return
  }
  await readFile(destination)
}

await db.connect()
try {
  await db.query('BEGIN')
  const has = async (table: string, column: string) => (await db.query(
    'SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 AND column_name = $2',
    [table, column],
  )).rows.length > 0

  if (await has('applications', 'resume_path')) {
    const files = await db.query(`
      SELECT a.id, a.resume_path, c.company_id FROM applications a
      JOIN candidates c ON a.candidate_id = c.id
      JOIN openings o ON o.id = a.opening_id
      JOIN branches b ON o.branch_id = b.id
      WHERE c.company_id = b.company_id AND a.resume_path NOT LIKE 'company/%' FOR UPDATE OF a`)
    for (const row of files.rows) {
      if (row.resume_path !== row.id + '.pdf') throw new Error('Nombre de CV inesperado.')
      const path = resumeRelativePath(row.company_id, row.id)
      await relocate(row.resume_path, join(uploadsDirectory, path), process.env.NUXT_RESUME_DIR || '.data/resumes')
      await db.query('UPDATE applications SET resume_path=$1 WHERE id=$2', [path, row.id])
    }
    const pending = await db.query("SELECT 1 FROM applications WHERE resume_path NOT LIKE 'company/%' LIMIT 1")
    if (pending.rows.length) throw new Error('Existen postulaciones sin empresa válida.')
  }

  if (await has('users', 'pic_user')) {
    const photos = await db.query("SELECT id, pic_user FROM users WHERE pic_user LIKE '/api/avatars/%' FOR UPDATE")
    for (const row of photos.rows) {
      const filename = row.pic_user.slice('/api/avatars/'.length)
      await relocate(filename, join(profileDirectory(row.id), filename), process.env.NUXT_PROFILE_PHOTO_DIR || '.data/profile-photos')
    }
  }

  if (await has('companies', 'logo')) {
    await db.query('ALTER TABLE companies ADD COLUMN logo_path TEXT')
    const ids = await db.query('SELECT id FROM companies WHERE logo IS NOT NULL')
    for (const { id } of ids.rows) {
      const path = logoRelativePath(id, 'logo-' + id + '.webp')
      const result = await db.query('SELECT logo FROM companies WHERE id=$1', [id])
      await saveVerified(logoFile(id, path), result.rows[0].logo)
      await db.query('UPDATE companies SET logo_path=$1 WHERE id=$2', [path, id])
    }
    await db.query('ALTER TABLE companies DROP COLUMN logo')
  }
  if (await has('companies', 'logo_path')) {
    const logos = await db.query("SELECT id, logo_path FROM companies WHERE logo_path NOT LIKE 'company/%' FOR UPDATE")
    for (const row of logos.rows) {
      const path = logoRelativePath(row.id, row.logo_path)
      await relocate(row.logo_path, logoFile(row.id, path))
      await db.query('UPDATE companies SET logo_path=$1 WHERE id=$2', [path, row.id])
    }
  }
  await db.query('COMMIT')
}
catch (error) {
  await db.query('ROLLBACK')
  throw error
}
finally {
  await db.end()
}
for (const [source, destination] of originals) {
  if (!(await readFile(source)).equals(await readFile(destination))) throw new Error('El archivo original cambió.')
  await unlink(source)
}
console.log('Archivos trasladados y verificados:', originals.length)
