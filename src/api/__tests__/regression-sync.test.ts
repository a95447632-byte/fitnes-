import { beforeEach, describe, expect, it } from 'vitest'
import { DB_KEY, getDB, resetDB, syncFromStorage } from '@/api/db'

beforeEach(() => {
  resetDB()
})

describe('20. ko‘p tab sinxronizatsiyasi', () => {
  it('boshqa tab yozgan o‘zgarish syncFromStorage bilan ko‘rinadi', () => {
    // "Boshqa tab" bazaga yangi a’zo yozdi
    const db = getDB()
    const other = {
      ...db,
      members: [
        ...db.members,
        {
          id: 'm_external',
          fullName: 'Boshqa Tab Mijozi',
          phone: '+998900000001',
          gender: 'male' as const,
          createdAt: new Date().toISOString(),
          isActive: true,
        },
      ],
    }
    localStorage.setItem(DB_KEY, JSON.stringify(other))

    // Ikkinchi tab hali eski keshni ko'radi
    expect(getDB().members.some((m) => m.id === 'm_external')).toBe(false)

    // Sinxronizatsiyadan keyin yangi ma'lumot ko'rinadi
    expect(syncFromStorage()).toBe(true)
    expect(getDB().members.some((m) => m.id === 'm_external')).toBe(true)
  })

  it('o‘zgarish bo‘lmasa syncFromStorage false qaytaradi', () => {
    getDB()
    expect(syncFromStorage()).toBe(false)
  })

  it('buzilgan JSON keshni o‘chirmaydi', () => {
    const before = getDB().members.length
    localStorage.setItem(DB_KEY, '{ buzilgan json')
    expect(syncFromStorage()).toBe(false)
    expect(getDB().members.length).toBe(before)
  })
})
