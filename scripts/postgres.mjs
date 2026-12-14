import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import pg from 'pg'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
dotenv.config({ path: resolve(root, '.env'), quiet: true })

const action = process.argv[2]
if (!['start', 'stop', 'status'].includes(action)) {
  throw new Error('Uso: node scripts/postgres.mjs start|stop|status')
}
if (!process.env.DATABASE_URL) {
  throw new Error('Copia .env.example a .env y configura DATABASE_URL.')
}

const url = new URL(process.env.DATABASE_URL)
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
  throw new Error('Este comando administra solo PostgreSQL local. Para una base externa utiliza DATABASE_URL y las herramientas de su servidor.')
}

const localDir = resolve(root, '.local')
const dataDir = resolve(localDir, 'postgres')
const user = decodeURIComponent(url.username)
const password = decodeURIComponent(url.password)
const database = decodeURIComponent(url.pathname.slice(1))
const port = url.port || '5432'

function run(binary, args, options = {}) {
  const result = spawnSync(binary, args, { cwd: root, encoding: 'utf8', ...options })
  if (result.error) {
    throw new Error(`No se pudo ejecutar ${binary}. Instala PostgreSQL y agrega sus binarios al PATH.`, { cause: result.error })
  }
  return result
}

function mustRun(binary, args) {
  const result = run(binary, args, { stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error(`${binary} terminó con código ${result.status}.`)
  }
}

const initialized = existsSync(resolve(dataDir, 'PG_VERSION'))
if (action === 'status') {
  if (!initialized) {
    console.log('PostgreSQL local aún no está inicializado. Ejecuta pnpm db:start.')
    process.exitCode = 1
  }
  else {
    const status = run('pg_ctl', ['-D', dataDir, 'status'])
    process.stdout.write(status.stdout)
    process.exitCode = status.status
  }
}
else if (action === 'stop') {
  if (initialized && run('pg_ctl', ['-D', dataDir, 'status']).status === 0) {
    mustRun('pg_ctl', ['-D', dataDir, '-m', 'fast', '-w', 'stop'])
  }
  else {
    console.log('PostgreSQL local ya está detenido.')
  }
}
else {
  mkdirSync(localDir, { recursive: true, mode: 0o700 })
  if (!initialized) {
    if (!user || !password || !database) {
      throw new Error('DATABASE_URL debe incluir usuario, contraseña y nombre de base de datos.')
    }
    const passwordFile = resolve(localDir, 'postgres-password')
    try {
      writeFileSync(passwordFile, `${password}\n`, { mode: 0o600 })
      mustRun('initdb', ['-D', dataDir, '-U', user, '--pwfile', passwordFile, '--auth-host=scram-sha-256', '--auth-local=scram-sha-256', '--encoding=UTF8', '--locale=C'])
    }
    finally {
      rmSync(passwordFile, { force: true })
    }
  }

  if (run('pg_ctl', ['-D', dataDir, 'status']).status !== 0) {
    mustRun('pg_ctl', ['-D', dataDir, '-l', resolve(localDir, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${port} -k /private/tmp`, '-w', 'start'])
  }

  const client = new pg.Client({
    host: url.hostname,
    port: Number(port),
    user,
    password,
    database: 'postgres',
    connectionTimeoutMillis: 5000,
  })
  try {
    await client.connect()
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database])
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${database.replaceAll('"', '""')}"`)
    }
    console.log(`PostgreSQL listo en ${url.hostname}:${port}; base ${database}.`)
  }
  finally {
    await client.end()
  }
}
