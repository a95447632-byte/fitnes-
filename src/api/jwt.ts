import type { Role, User } from '@/shared/types'
import { uid } from '@/shared/lib/utils'

export interface JwtPayload {
  sub: string
  role: Role
  memberId?: string
  trainerId?: string
  iat: number
  exp: number
  jti: string
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

/**
 * Standart 3 qismli JWT token (header.payload.signature) yaratadi.
 * Real backend ulanganda server tomonidan imzolangan JWT keladi;
 * frontend esa xuddi shu decode/exp tekshiruvini ishlatadi.
 */
export function createJwt(user: User, ttlSeconds = 12 * 3600): string {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload: JwtPayload = {
    sub: user.id,
    role: user.role,
    ...(user.memberId ? { memberId: user.memberId } : {}),
    ...(user.trainerId ? { trainerId: user.trainerId } : {}),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
    jti: uid('jwt'),
  }
  const body = toBase64Url(JSON.stringify(payload))
  const sig = toBase64Url(`olymp-sig:${header}.${body}`)
  return `${header}.${body}.${sig}`
}

export function decodeJwt(token: string | null | undefined): JwtPayload | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    return JSON.parse(fromBase64Url(parts[1])) as JwtPayload
  } catch {
    return null
  }
}

export function isJwtExpired(token: string | null | undefined): boolean {
  const payload = decodeJwt(token)
  if (!payload || typeof payload.exp !== 'number') return true
  return Math.floor(Date.now() / 1000) >= payload.exp
}
