import 'dotenv/config'
import { disconnectPrisma, usePrisma } from '../server/utils/prisma'

const prisma = usePrisma()

try {
  await prisma.role.upsert({
    where: { name: 'user' },
    update: {},
    create: { name: 'user', permissions: {} },
  })
  await prisma.role.upsert({
    where: { name: 'admin' },
    update: {},
    create: { name: 'admin', permissions: { admin: true } },
  })
  console.log('Roles user y admin disponibles. No se crean cuentas ni contraseñas predeterminadas.')
}
finally {
  await disconnectPrisma()
}
