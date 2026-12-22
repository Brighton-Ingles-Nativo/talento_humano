import type { Prisma } from '../../generated/prisma/client'

export const authUserSelect = {
  id: true,
  username: true,
  email: true,
  name: true,
  picture: true,
  active: true,
  emailVerified: true,
  roleId: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: { id: true, name: true, permissions: true, createdAt: true },
  },
} satisfies Prisma.UserSelect

type AuthUserRecord = Prisma.UserGetPayload<{ select: typeof authUserSelect }>

export function authPermissions(value: Prisma.JsonValue): Record<string, boolean> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'),
  )
}

export function serializeAuthUser(user: AuthUserRecord) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    pic_user: user.picture?.replace(/^\/api\/avatars\//, '/api/core/storage/avatars/') ?? null,
    active: user.active,
    email_verified: user.emailVerified,
    role_id: user.roleId,
    created_at: user.createdAt.toISOString(),
    updated_at: user.updatedAt.toISOString(),
    role: {
      id: user.role.id,
      name: user.role.name,
      permissions: authPermissions(user.role.permissions),
      created_at: user.role.createdAt.toISOString(),
    },
  }
}
