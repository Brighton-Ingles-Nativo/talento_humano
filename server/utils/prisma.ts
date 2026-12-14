import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

const databaseGlobal = globalThis as typeof globalThis & {
  prisma?: PrismaClient
}

export function usePrisma() {
  if (databaseGlobal.prisma) {
    return databaseGlobal.prisma
  }

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL no está configurada.')
  }

  const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 })
  databaseGlobal.prisma = new PrismaClient({ adapter })
  return databaseGlobal.prisma
}

export async function disconnectPrisma() {
  await databaseGlobal.prisma?.$disconnect()
  databaseGlobal.prisma = undefined
}
