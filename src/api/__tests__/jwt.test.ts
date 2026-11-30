import { describe, expect, it } from 'vitest'
import { createJwt, decodeJwt, isJwtExpired } from '@/api/jwt'
import type { User } from '@/shared/types'

const memberUser: User = {
  id: 'u_member_1',
  fullName: 'Toshmatov Temur',
  login: 'member1',
  role: 'member',
  language: 'uz',
  isActive: true,
  memberId: 'm_1',
}

describe('JWT auth utilities', () => {
  it('creates and decodes a valid 3-part JWT for members and staff', () => {
    const token = createJwt(memberUser, 3600)
    expect(token.split('.')).toHaveLength(3)

    const payload = decodeJwt(token)
    expect(payload).not.toBeNull()
    expect(payload?.sub).toBe('u_member_1')
    expect(payload?.role).toBe('member')
    expect(payload?.memberId).toBe('m_1')
    expect(isJwtExpired(token)).toBe(false)
  })

  it('detects expired or malformed tokens', () => {
    const expired = createJwt(memberUser, -10)
    expect(isJwtExpired(expired)).toBe(true)
    expect(decodeJwt('invalid-token')).toBeNull()
    expect(isJwtExpired(null)).toBe(true)
  })
})
