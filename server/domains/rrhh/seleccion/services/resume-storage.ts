import { mkdir, open, readFile, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { resumeRelativePath, uploadsDirectory } from '../../../../core/storage/uploads'

export function resumeFile(companyId: string, id: string, storedPath: string) {
  if (storedPath !== resumeRelativePath(companyId, id)) {
    throw new Error('Ruta de CV inválida')
  }
  return join(uploadsDirectory, storedPath)
}

export async function storeResume(companyId: string, id: string, bytes: Buffer) {
  const storedPath = resumeRelativePath(companyId, id)
  const path = resumeFile(companyId, id, storedPath)
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const handle = await open(path, 'wx', 0o600)
  try {
    try {
      await handle.writeFile(bytes)
      await handle.sync()
    }
    finally {
      await handle.close()
    }
  }
  catch (error) {
    await unlink(path)
    throw error
  }
  return storedPath
}

export function readResume(companyId: string, id: string, storedPath: string) {
  return readFile(resumeFile(companyId, id, storedPath))
}
