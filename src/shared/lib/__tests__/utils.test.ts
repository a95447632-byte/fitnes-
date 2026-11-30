import { describe, expect, it } from 'vitest'
import { hashSecret, normalizePhone, phoneIsValid, uid, verifySecret } from '@/shared/lib/utils'

describe('utils', () => {
  it('normalizes Uzbekistan phone numbers', () => {
    expect(normalizePhone('901234567')).toBe('+998901234567')
    expect(normalizePhone('+998 (90) 123-45-67')).toBe('+998901234567')
    expect(normalizePhone('0998901234567')).toBe('+998901234567')
    expect(normalizePhone('12345')).toBeNull()
    expect(phoneIsValid('998901234567')).toBe(true)
    expect(phoneIsValid('abc')).toBe(false)
  })

  it('hashes and verifies secrets deterministically', () => {
    const hashed = hashSecret('director123')
    expect(hashed).toMatch(/^h\$/)
    expect(hashed).not.toBe('director123')
    expect(verifySecret('director123', hashed)).toBe(true)
    expect(verifySecret('wrongpass', hashed)).toBe(false)
    expect(verifySecret('1234', hashSecret('1234'))).toBe(true)
    // Legacy plain text fallback
    expect(verifySecret('legacy', 'legacy')).toBe(true)
    expect(verifySecret('legacy', null)).toBe(false)
  })

  it('generates prefixed unique ids', () => {
    const a = uid('m')
    const b = uid('m')
    expect(a.startsWith('m_')).toBe(true)
    expect(a).not.toBe(b)
  })
})
