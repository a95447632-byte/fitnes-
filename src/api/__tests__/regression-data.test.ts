import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, getDB, resetDB } from '@/api/db'
import { membersApi, subscriptionsApi, trainersApi } from '@/api/client'
import { addDays, today } from '@/shared/lib/date'
import type { User } from '@/shared/types'

const director: User = {
  id: 'u_director',
  fullName: 'Ismoiljon Karimov',
  login: 'director',
  role: 'director',
  language: 'uz',
  isActive: true,
}

beforeEach(() => {
  resetDB()
})

describe('11. muzlatish erta bekor qilinsa faqat qolgan kunlar qaytadi', () => {
  it('kelajakdagi muzlatish bekor qilinsa endDate avvalgi holatga qaytadi', async () => {
    const item = (await membersApi.list(director)).find((i) => i.status === 'active' && i.subscription)!
    const subId = item.subscription!.id
    const db = getDB()
    const sub = db.subscriptions.find((s) => s.id === subId)!
    sub.startDate = addDays(today(), 5)
    sub.endDate = addDays(today(), 35)
    const beforeEnd = sub.endDate!

    await subscriptionsApi.freeze(
      { subscriptionId: subId, startDate: addDays(today(), 20), days: 10, reason: 'safar' },
      director,
    )
    const afterFreeze = getDB().subscriptions.find((s) => s.id === subId)!
    expect(afterFreeze.endDate).toBe(addDays(beforeEnd, 10))

    // Muzlatish hali boshlanmagan — bekor qilinsa qo'shilgan 10 kun to'liq qaytadi
    await subscriptionsApi.unfreeze(subId, director)
    const afterUnfreeze = getDB().subscriptions.find((s) => s.id === subId)!
    expect(afterUnfreeze.endDate).toBe(beforeEnd)
    expect(afterUnfreeze.status).toBe('active')
  })

  it('amalda bo‘lgan muzlatish bekor qilinsa faqat kelmagan kunlar qaytadi', async () => {
    const item = (await membersApi.list(director)).find((i) => i.status === 'active' && i.subscription)!
    const subId = item.subscription!.id
    const db = getDB()
    const sub = db.subscriptions.find((s) => s.id === subId)!
    sub.startDate = addDays(today(), -10)
    sub.endDate = addDays(today(), 20)
    const beforeEnd = sub.endDate!

    // Bugun boshlanadigan 6 kunlik muzlatish
    await subscriptionsApi.freeze(
      { subscriptionId: subId, startDate: today(), days: 6, reason: 'safar' },
      director,
    )
    expect(getDB().subscriptions.find((s) => s.id === subId)!.endDate).toBe(addDays(beforeEnd, 6))

    await subscriptionsApi.unfreeze(subId, director)
    const after = getDB().subscriptions.find((s) => s.id === subId)!
    // Bugun ishlatilgan 1 kun qoladi, 5 kun qaytadi
    expect(after.endDate).toBe(addDays(beforeEnd, 1))
  })
})

describe('19. ish haqi xarajati davr sanasiga yoziladi', () => {
  it('salary expenseDate = periodTo (to‘lov sanasi emas)', async () => {
    const t = (await trainersApi.list())[0]
    const cal = await trainersApi.calculate(
      { trainerId: t.id, periodFrom: '2026-10-01', periodTo: '2026-10-31' },
      director,
    )
    const paid = await trainersApi.pay(cal.id, director)
    const expense = getDB().expenses.find((e) => e.id === paid.expenseId)!
    expect(expense.expenseDate).toBe('2026-10-31')
  })
})

describe('15. baza sxemasi migratsiyasi', () => {
  it('eski v8 bazasi v9 ga ko‘chiriladi va ma’lumot saqlanadi', async () => {
    const { DB_KEY, __resetDbCacheForTests } = await import('@/api/db')
    const current = getDB()
    const legacy = { ...current, version: 1, counters: { ...current.counters, payment: 5 } }
    localStorage.setItem('fitcrm.db.v8', JSON.stringify(legacy))
    localStorage.removeItem(DB_KEY)
    __resetDbCacheForTests()

    const reloaded = getDB()
    expect(reloaded.members.length).toBe(legacy.members.length)
    expect(reloaded.version).toBe(2)
    // Migratsiya haqiqiy eng katta chek raqamidan counter yasaydi
    expect(reloaded.counters.payment).toBeGreaterThanOrEqual(5)
    expect(localStorage.getItem(DB_KEY)).toBeTruthy()
  })
})

describe('5. sozlamalar: minimal chegara', () => {
  it('DEFAULT_SETTINGS o‘zgarmagan (regressiya emas)', () => {
    expect(DEFAULT_SETTINGS.receptionDiscountLimit).toBe(10)
  })
})
