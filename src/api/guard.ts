/**
 * API darajasidagi ruxsat tekshiruvi (mock "backend" himoyasi).
 * Route guard faqat UI'ni yashiradi; real himoya shu yerda — rol tekshiriladi.
 */
import type { Permission, Role, User } from '@/shared/types'
import { ROLE_PERMISSIONS } from '@/shared/lib/permissions'
import { ApiError } from '@/api/errors'

export function assertRole(actor: User | null | undefined, roles: Role[]): User {
  if (!actor) throw new ApiError('unauthorized', 'Avtorizatsiya kerak')
  if (!roles.includes(actor.role)) throw new ApiError('forbidden', 'Ruxsat yo`q')
  return actor
}

export function assertPermission(actor: User | null | undefined, permission: Permission): User {
  if (!actor) throw new ApiError('unauthorized', 'Avtorizatsiya kerak')
  if (!ROLE_PERMISSIONS[actor.role].includes(permission)) {
    throw new ApiError('forbidden', 'Ruxsat yo`q')
  }
  return actor
}


export function assertMember(actor: User | null | undefined): User {
  if (!actor || actor.role !== 'member') {
    throw new ApiError('forbidden', 'Faqat mijoz kabineti')
  }
  if (!actor.memberId) throw new ApiError('no_member_link', 'Hisob a`zoga bog`lanmagan')
  return actor
}

/** Xodim aktori (direktor/resepshn/trener) — mijoz emas */
export function assertStaff(actor: User | null | undefined): User {
  if (!actor) throw new ApiError('unauthorized', 'Avtorizatsiya kerak')
  if (actor.role === 'member') throw new ApiError('forbidden', 'Xodimlar uchun sahifa')
  return actor
}
