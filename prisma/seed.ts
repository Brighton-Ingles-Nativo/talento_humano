import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

if (existsSync('.env')) process.loadEnvFile('.env')
const dumpFile = join(import.meta.dirname, 'seed.sql')
const uploads = resolve(process.env.NUXT_UPLOADS_DIR || 'uploads')
const digest = (data: string) => createHash('sha256').update(data).digest('hex')

function connection() {
  const url = new URL(process.env.DATABASE_URL || '')
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || process.env.NODE_ENV === 'production'
    || (url.searchParams.get('schema') || 'public') !== 'public' || url.pathname.length < 2) {
    throw new Error('El respaldo de demostración requiere PostgreSQL local y el esquema public.')
  }
  return url
}

function postgres(args: string[], input?: string) {
  const url = connection()
  const windows = process.platform === 'win32'
  const name = windows ? 'psql.exe' : 'psql'
  const installed = join(process.env.ProgramFiles || 'C:/Program Files', 'PostgreSQL', '18', 'bin')
  const dir = process.env.PG_BIN || (windows && existsSync(join(installed, name)) ? installed : '')
  const result = spawnSync(join(dir, name), args, {
    encoding: 'utf8', input, windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    env: {
      ...process.env, PGHOST: url.hostname.replace('[','').replace(']',''), PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: decodeURIComponent(url.pathname.slice(1)), PGCLIENTENCODING: 'UTF8',
    },
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('psql: ' + result.stderr.split(/\r?\n/)[0])
  return result.stdout
}

function query(sql: string) {
  return postgres(['-X','-w','-qAt','-v','ON_ERROR_STOP=1','-f','-'], sql)
}

const update = process.argv.includes('--update')
const require = createRequire(import.meta.url)
function run(...args: string[]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('No se pudo preparar el esquema de PostgreSQL.')
}

function deploy() {
  if (!existsSync(join(import.meta.dirname, 'migrations'))) return
  const legacy = query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public'
    AND ((table_name='companies' AND column_name='logo') OR (table_name='applications' AND column_name='resume'));`)
  if (legacy.includes('logo')) run('--import','tsx','scripts/migrate-uploads.ts')
  if (legacy.includes('resume')) run('--import','tsx','scripts/migrate-resumes.ts')
  run(require.resolve('prisma/build/index.js'), 'migrate', 'deploy')
}

type Block = { columns: string[], data: string[] }
const quote = (name: string) => '"' + name.replaceAll('"','""') + '"'

// Solo se leen los bloques COPY del dump. Prisma controla el DDL y su historial.
function readBlocks(sql: string) {
  const blocks = new Map<string, Block>()
  const lines = sql.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (!line.startsWith('COPY ')) continue
    const match = /^COPY public\.("[\w]+"|\w+) \((["\w, ]+)\) FROM stdin;$/.exec(line)
    if (!match) throw new Error('Formato COPY incompatible.')
    const name = match[1]!.replaceAll('"','')
    const columns = match[2]!.replaceAll('"','').split(', ')
    const data: string[] = []
    while (++i < lines.length && lines[i] !== '\\.') data.push(lines[i]!)
    if (i === lines.length || blocks.has(name)) throw new Error('Bloque COPY incompleto o duplicado: ' + name)
    if (!['_prisma_migrations','user_sessions'].includes(name)) blocks.set(name, { columns, data })
  }
  if (!blocks.has('roles') || !blocks.has('users')) throw new Error('Respaldo incompleto.')
  return blocks
}

type Table = { name: string, pk: string[], parents: string[] }
function ordered(blocks: Map<string, Block>) {
  const tables: Table[] = JSON.parse(query(`
    SELECT json_agg(t) FROM (
      SELECT c.relname AS name,
        ARRAY(SELECT a.attname FROM pg_index i
          JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
          WHERE i.indrelid=c.oid AND i.indisprimary) AS pk,
        ARRAY(SELECT p.relname FROM pg_constraint f JOIN pg_class p ON p.oid=f.confrelid
          WHERE f.conrelid=c.oid AND f.contype='f' AND f.confrelid<>c.oid) AS parents
      FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'
    ) t;`))
  const pending = new Set(blocks.keys())
  const result: Table[] = []
  while (pending.size) {
    const table = tables.find(t => pending.has(t.name) && !t.parents.some(p => pending.has(p)))
    if (!table || !table.pk.length) throw new Error('Verifica tablas, claves y dependencias: ' + [...pending].join(', '))
    result.push(table)
    pending.delete(table.name)
  }
  return result
}

function merge(blocks: Map<string, Block>) {
  const sql = ['BEGIN;', 'SET LOCAL lock_timeout = \'10s\';', 'SET LOCAL search_path = public, pg_temp;']
  for (const { name, pk } of ordered(blocks)) {
    const { columns, data } = blocks.get(name)!
    const table = 'public.' + quote(name)
    const cols = columns.map(quote).join(', ')
    const temp = 'pg_temp.' + quote('seed_' + name)
    // Una sola inserción por tabla permite padres e hijos en course_nodes en cualquier orden.
    sql.push(`CREATE TEMP TABLE ${temp} ON COMMIT DROP AS SELECT ${cols} FROM ${table} WITH NO DATA;`,
      `COPY ${temp} (${cols}) FROM stdin;`, ...data, '\\.')
    if (name === 'users') {
      sql.push(`UPDATE ${temp} u SET role_id=r.id FROM pg_temp.seed_roles old_role
        JOIN public.roles r ON r.name=old_role.name WHERE u.role_id=old_role.id;`)
    }
    const keys = name === 'roles' ? ['name'] : pk
    const fields = columns.filter(c => !keys.includes(c) && !pk.includes(c)).map(quote)
    const action = update && fields.length
      ? 'UPDATE SET ' + fields.map(c => c + '=EXCLUDED.' + c).join(', ')
        + ' WHERE to_jsonb(dest) IS DISTINCT FROM to_jsonb(EXCLUDED)'
      : 'NOTHING'
    sql.push(`INSERT INTO ${table} AS dest (${cols}) SELECT ${cols} FROM ${temp} WHERE true
      ON CONFLICT (${keys.map(quote).join(', ')}) DO ${action};`)
  }
  sql.push('COMMIT;')
  query(sql.join('\n')+'\n')
}

// Una base importada por SQL puede tener tablas sin historial de Prisma.
// Solo se crean objetos ausentes. No se inventan migraciones aplicadas.
function completeSchema(sql: string, existing: Set<string>) {
  const types = new Set(query("SELECT typname FROM pg_type WHERE typnamespace='public'::regnamespace;").trim().split(/\r?\n/))
  const ddl = ['BEGIN;', "SET LOCAL lock_timeout = '10s';"]
  const schema = sql.replace(/^COPY public\.[^\n]+\n[\s\S]*?^\\\.$/gm, '')
  for (const [statement] of schema.matchAll(/^(?:CREATE TYPE|CREATE TABLE|ALTER TABLE ONLY|CREATE (?:UNIQUE )?INDEX) [\s\S]*?;$/gm)) {
    const name = /(?:^CREATE TYPE |^CREATE TABLE |^ALTER TABLE ONLY | ON )public\."?(\w+)"?/.exec(statement)?.[1]
    if (!name || name === '_prisma_migrations') continue
    if (statement.startsWith('CREATE TYPE') ? !types.has(name) : !existing.has(name)) ddl.push(statement)
  }
  if (ddl.length > 2) query([...ddl,'COMMIT;'].join('\n'))
}

function restore() {
  connection()
  const sql = readFileSync(dumpFile,'utf8').replaceAll('\r\n','\n')
  const footer = /^-- palma-sha256 ([a-f0-9]{64})\n$/.exec(sql.slice(sql.lastIndexOf('-- palma-sha256 ')))
  if (!footer || digest(sql.slice(0,-footer[0].length)) !== footer[1]) throw new Error('El respaldo está incompleto o modificado.')
  const blocks = readBlocks(sql)
  const missing = []
  for (const [,encoded,bytes] of sql.matchAll(/^-- palma-upload (\S+) (\S*)$/gm)) {
    const path = Buffer.from(encoded!,'base64').toString('utf8')
    if (path.split('/').some(part => ['', '.', '..'].includes(part)) || /[\\:]/.test(path)) throw new Error('Ruta inválida.')
    const data = Buffer.from(bytes!,'base64')
    const target = join(uploads,path)
    if (!existsSync(target)) missing.push({ data, target })
    else if (!readFileSync(target).equals(data)) throw new Error('Existe un archivo local distinto en ' + path)
  }
  const existing = new Set(query("SELECT tablename FROM pg_tables WHERE schemaname='public';").trim().split(/\r?\n/))
  const managed = existing.has('_prisma_migrations')
    && query('SELECT EXISTS (SELECT FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL);').trim() === 't'
  const empty = !existing.has('_prisma_migrations') && !existing.has('user_sessions')
    && ![...blocks.keys()].some(name => existing.has(name))
  if (empty) {
    // El dump ya incluye las tablas, restricciones y el historial de migraciones.
    const clean = sql.replace(/^COPY public\.user_sessions [^\n]+\n[\s\S]*?^\\\.$/m, '')
    postgres(['-X','-w','-q','-1','-v','ON_ERROR_STOP=1','-f','-'], clean)
  }
  if (managed) deploy()
  else if (!empty) {
    console.log('Esquema sin historial de Prisma. Se conservarán las tablas existentes.')
    completeSchema(sql, existing)
  }
  for (const { data, target } of missing) {
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target,data,{ flag:'wx',mode:0o600 })
  }
  if (!empty) merge(blocks)
  console.log('Respaldo', dumpFile, '· tablas procesadas', blocks.size, '· archivos recuperados', missing.length)
}

if (!existsSync(dumpFile)) throw new Error('Coloca seed.sql junto a seed.ts.')
restore()
