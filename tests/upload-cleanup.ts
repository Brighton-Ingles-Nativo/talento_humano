import { rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { uploadsDirectory } from '../server/core/storage/uploads'

export async function removeEmptyTestDirectory(...parts: string[]) {
  try {
    await rmdir(join(uploadsDirectory, ...parts))
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}
