import { beforeEach, describe, expect, it } from 'vitest'
import { resetDB } from '@/api/db'
import { approvalsApi, cashboxApi, membersApi, reportsApi, subscriptionsApi, tariffsApi } from '@/api/client'
import { salesApi } from '@/api/shop'
import { DEFAULT_SETTINGS } from '@/api/db'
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

const reception: User = {
  id: 'u_reception',
  fullName: 'Dilnoza Yusupova',
  login: 'reception',
  role: 'reception',
  language: 'uz',
  isActive: true,
}

const trainer: User = {
  id: 'u_trainer',
  fullName: 'Sardor Rahimov',
  login: 'trainer',
  role: 'trainer',
  language: 'uz',
  isActive: true,
  trainerId: 'tr_1',
}

/** Har test oldidan demo bazani noldan yaratamiz va smena ochamiz */
beforeEach(() => {
  resetDB()
})

async function openShift() {
  const existing = await cashboxApi.currentShift()
  if (existing) return existing
  return cashboxApi.openShift(500000, director)
}

describe('API ruxsat tekshiruvi', () => {
  it('resepshn tarifni tahrirlay olmaydi', async () => {
    const tf = (await tariffsApi.list())[0]
    await expect(tariffsApi.update(tf.id, { price: 1 }, reception)).rejects.toThrow()
  })

  it('trener mijoz yarata olmaydi', async () => {
    await expect(
      membersApi.create(
        { fullName: 'Test Testov', phone: '+998901112233', gender: 'male' },
        trainer,
      ),
    ).rejects.toThrow()
  })

  it('to`lovni faqat direktor bevosita bekor qiladi', async () => {
    await openShift()
    const member = (await membersApi.list(director))[0]
    const tf = (await tariffsApi.list()).find((t) => t.isActive)!
    const res = await subscriptionsApi.sell(
      {
        memberId: member.member.id,
        tariffId: tf.id,
        startMode: 'today',
        discountPercent: 0,
        discountAmount: 0,
        paidNow: tf.price,
        splits: [{ method: 'cash', amount: tf.price }],
      },
      director,
    )
    expect(res.payment).not.toBeNull()
    await expect(
      cashboxApi.voidDirect(res.payment!.id, 'xato', reception),
    ).rejects.toThrow()
  })
})

describe('chegirma limiti', () => {
  it('summa bilan limitni chetlab o`tib bo`lmaydi (resepshn)', async () => {
    await openShift()
    const member = (await membersApi.list(director))[0]
    const tf = (await tariffsApi.list()).find((t) => t.isActive)!
    // discountAmount = to'liq narx → 100% chegirma → tasdiqqa ketadi (bepul sotilmaydi)
    const res = await subscriptionsApi.sell(
      {
        memberId: member.member.id,
        tariffId: tf.id,
        startMode: 'today',
        discountPercent: 0,
        discountAmount: tf.price,
        discountReason: 'hammasi',
        paidNow: 0,
        splits: [],
      },
      reception,
    )
    expect(res.subscription.awaitingDiscountApproval).toBe(true)
    expect(res.subscription.status).toBe('pending')
  })

  it('katta chegirma tasdiqqa ketadi va rad etilsa narx qaytadi', async () => {
    await openShift()
    const member = (await membersApi.list(director))[0]
    const tf = (await tariffsApi.list()).find((t) => t.isActive)!
    const res = await subscriptionsApi.sell(
      {
        memberId: member.member.id,
        tariffId: tf.id,
        startMode: 'today',
        discountPercent: 30,
        discountAmount: 0,
        discountReason: 'Doimiy mijoz',
        paidNow: Math.round(tf.price * 0.7),
        splits: [{ method: 'cash', amount: Math.round(tf.price * 0.7) }],
      },
      reception,
    )
    expect(res.approval).not.toBeNull()
    expect(res.subscription.awaitingDiscountApproval).toBe(true)

    const decided = await approvalsApi.decide(res.approval!.id, 'rejected', 'yo‘q', director)
    expect(decided.status).toBe('rejected')

    const subs = await membersApi.subscriptions(member.member.id, director)
    const sub = subs.find((s) => s.id === res.subscription.id)!
    expect(sub.totalPrice).toBe(tf.price)
    expect(sub.discountAmount).toBe(0)
    expect(sub.awaitingDiscountApproval).toBe(false)
  })
})

describe('POS va hisobot', () => {
  it('smena yopiq bo`lsa sotuv bloklanadi', async () => {
    const { productsApi } = await import('@/api/shop')
    const product = (await productsApi.list())[0]
    const shift = await cashboxApi.currentShift()
    if (shift) {
      await cashboxApi.closeShift(shift.id, shift.openingCash, 'test', director)
    }
    await expect(
      salesApi.checkout(
        { lines: [{ productId: product.id, quantity: 1 }], splits: [{ method: 'cash', amount: product.price }] },
        director,
      ),
    ).rejects.toMatchObject({ code: 'no_shift' })
  })

  it('sotuv hisobotga va kassaga kiradi', async () => {
    await openShift()
    const { productsApi } = await import('@/api/shop')
    const product = (await productsApi.list())[0]
    const sale = await salesApi.checkout(
      { lines: [{ productId: product.id, quantity: 2 }], splits: [{ method: 'cash', amount: product.price * 2 }] },
      director,
    )
    expect(sale.total).toBe(product.price * 2)

    const report = await reportsApi.summary(today(), today(), director)
    expect(report.productIncome).toBeGreaterThanOrEqual(sale.total)

    const after = (await productsApi.list()).find((p) => p.id === product.id)!
    expect(after.stock).toBe(product.stock - 2)
  })

  it('POS chegirmasi resepshn limitidan oshsa bloklanadi', async () => {
    await openShift()
    const { productsApi } = await import('@/api/shop')
    const product = (await productsApi.list())[0]
    await expect(
      salesApi.checkout(
        {
          lines: [{ productId: product.id, quantity: 1 }],
          discountAmount: product.price,
          splits: [{ method: 'cash', amount: 0 }],
        },
        reception,
      ),
    ).rejects.toMatchObject({ code: 'discount_limit' })
  })
})

describe('sozlamalar validatsiyasi', () => {
  it('muzlatish min > max qabul qilinmaydi', async () => {
    const { settingsApi } = await import('@/api/client')
    await expect(
      settingsApi.update({ freezeMinDays: 40, freezeMaxDays: 10 }, director),
    ).rejects.toMatchObject({ code: 'invalid_setting' })
  })

  it('manfiy qiymat qabul qilinmaydi', async () => {
    const { settingsApi } = await import('@/api/client')
    await expect(settingsApi.update({ debtTermDays: -1 }, director)).rejects.toThrow()
  })
})

describe('muzlatishni tugatish', () => {
  it('faol abonementni muzlatib, keyin faollashtirish mumkin', async () => {
    await openShift()
    const member = (await membersApi.list(director)).find((m) => m.status === 'active')!
    const sub = await subscriptionsApi.freeze(
      {
        subscriptionId: member.subscription!.id,
        startDate: today(),
        days: DEFAULT_SETTINGS.freezeMinDays,
        reason: 'safar',
      },
      director,
    )
    expect(sub.subscription.status).toBe('frozen')
    const un = await subscriptionsApi.unfreeze(member.subscription!.id, director)
    expect(un.status).toBe('active')
  })

  it('muzlatilmagan abonementni tugatib bo`lmaydi', async () => {
    const member = (await membersApi.list(director))[0]
    if (!member.subscription) return
    await expect(subscriptionsApi.unfreeze(member.subscription.id, director)).rejects.toThrow()
    void addDays
  })
})

