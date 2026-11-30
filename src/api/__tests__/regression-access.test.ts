import { beforeEach, describe, expect, it } from 'vitest'
import { getDB, resetDB } from '@/api/db'
import {
  cashboxApi,
  checkinsApi,
  membersApi,
  scheduleApi,
} from '@/api/client'
import { addDays, today } from '@/shared/lib/date'
import type { Subscription, User } from '@/shared/types'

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

const trainerA: User = {
  id: 'u_trainer',
  fullName: 'Sardor Rahimov',
  login: 'trainer',
  role: 'trainer',
  language: 'uz',
  isActive: true,
  trainerId: 'tr_1',
}

beforeEach(() => {
  resetDB()
})

/** A'zoga berkitilgan abonementni to'g'ridan-to'g'ri bazaga qo'shish */
function attachSub(memberId: string, patch: Partial<Subscription>): Subscription {
  const db = getDB()
  const tariff = db.tariffs.find((t) => t.isActive)!
  const sub: Subscription = {
    id: `probe_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    memberId,
    tariffId: tariff.id,
    tariffName: tariff.name,
    priceSnapshot: 200_000,
    discountAmount: 0,
    discountPercent: 0,
    totalPrice: 200_000,
    paidAmount: 200_000,
    debtDueDate: null,
    startDate: addDays(today(), -5),
    endDate: addDays(today(), 25),
    remainingVisits: null,
    status: 'active',
    isImported: false,
    awaitingDiscountApproval: false,
    createdAt: new Date().toISOString(),
    ...patch,
  }
  db.subscriptions.push(sub)
  return sub
}

function memberWithoutSub(): { id: string; name: string } {
  const db = getDB()
  const used = new Set(db.subscriptions.map((s) => s.memberId))
  const m = db.members.find((x) => !used.has(x.id) && x.isActive)!
  return { id: m.id, name: m.fullName }
}

describe('10. check-in mantiqiy teshiklari', () => {
  it('cancelled abonement bilan kirib bo‘lmaydi', () => {
    const target = memberWithoutSub()
    attachSub(target.id, { status: 'cancelled' })
    const db = getDB()
    const member = db.members.find((m) => m.id === target.id)!
    const ev = checkinsApi.evaluate(member)
    expect(ev.blocksEntry).toBe(true)
  })

  it('kelajakdagi startDate bilan kirib bo‘lmaydi', () => {
    const target = memberWithoutSub()
    const start = addDays(today(), 20)
    attachSub(target.id, { startDate: start, endDate: addDays(start, 30) })
    const member = getDB().members.find((m) => m.id === target.id)!
    const ev = checkinsApi.evaluate(member)
    expect(ev.blocksEntry).toBe(true)
  })

  it('bloklangan (isActive=false) a’zo kirib bo‘lmaydi va check-in yaratilmaydi', async () => {
    const target = memberWithoutSub()
    attachSub(target.id, {})
    const db = getDB()
    const member = db.members.find((m) => m.id === target.id)!
    member.isActive = false

    const ev = checkinsApi.evaluate(member)
    expect(ev.blocksEntry).toBe(true)

    await expect(
      checkinsApi.create({ memberId: target.id }, director),
    ).rejects.toMatchObject({ code: 'member_inactive' })
  })

  it('takroriy kirishni bekor qilish bepul tashrif bermaydi', async () => {
    const db = getDB()
    // Kun vaqti tufayli `reason_time` chiqmasligi uchun vaqt cheklovisiz tarif
    // yaratib, a'zoga shu tarifdagi abonement beramiz.
    const unlimited = {
      ...db.tariffs[0],
      id: 'tf_probe_unlimited',
      name: 'Probe unlimited',
      isActive: true,
      allowedFrom: undefined,
      allowedTo: undefined,
      durationDays: 30,
    }
    db.tariffs.push(unlimited)
    const target = memberWithoutSub()
    const sub = attachSub(target.id, { tariffId: unlimited.id, remainingVisits: 5 })
    const subId = sub.id
    const visits = () => db.subscriptions.find((s) => s.id === subId)!.remainingVisits!
    const v0 = visits()
    expect(v0).toBe(5)
    const member = db.members.find((m) => m.id === target.id)!

    await checkinsApi.create({ memberId: member.id }, director)
    expect(visits()).toBe(v0 - 1)

    const repeat = await checkinsApi.create({ memberId: member.id }, director)
    expect(visits()).toBe(v0 - 1) // takroriy tashrif ayirilmaydi

    await checkinsApi.cancel(repeat.id, director)
    // Takroriy tashrif hech narsa ayirmagan → bekor qilish ham +1 bermaydi
    expect(visits()).toBe(v0 - 1)
  })

  it('checkout bekor qilingan yoki yopilgan tashrifni qayta yopmaydi', async () => {
    const db = getDB()
    const closed = db.checkIns.find((c) => c.checkedOutAt && !c.isCancelled)!
    await expect(
      checkinsApi.checkout(closed.id, director),
    ).rejects.toMatchObject({ code: 'already_closed' })

    const cancelled = db.checkIns.find((c) => c.isCancelled)
    if (cancelled) {
      await expect(
        checkinsApi.checkout(cancelled.id, director),
      ).rejects.toMatchObject({ code: 'cancelled_visit' })
    }
  })
})

describe('8. direktor PIN API darajasida tekshiriladi', () => {
  it('PINsiz override qabul qilinmaydi', async () => {
    const items = await membersApi.list(director)
    const blocked = items.find((i) => !i.subscription)!
    await expect(
      checkinsApi.create(
        { memberId: blocked.member.id, overrideBy: reception.id, overrideReason: 'sabab' },
        reception,
      ),
    ).rejects.toMatchObject({ code: 'override_forbidden' })
  })

  it('noto‘g‘ri PIN rad etiladi, to‘g‘ri PIN o‘tadi', async () => {
    const items = await membersApi.list(director)
    const blocked = items.find((i) => !i.subscription)!
    await expect(
      checkinsApi.create(
        {
          memberId: blocked.member.id,
          overrideBy: reception.id,
          overrideReason: 'sabab',
          directorPin: '0000',
        },
        reception,
      ),
    ).rejects.toMatchObject({ code: 'invalid_pin' })

    const ci = await checkinsApi.create(
      {
        memberId: blocked.member.id,
        overrideBy: reception.id,
        overrideReason: 'sabab',
        directorPin: '1234',
      },
      reception,
    )
    expect(ci.overrideReason).toBe('sabab')
  })

  it('PIN urinishlarida cheklov bor', async () => {
    const items = await membersApi.list(director)
    const blocked = items.find((i) => !i.subscription)!
    for (let i = 0; i < 5; i++) {
      await expect(
        checkinsApi.create(
          { memberId: blocked.member.id, overrideBy: reception.id, overrideReason: 'x', directorPin: '9999' },
          reception,
        ),
      ).rejects.toBeTruthy()
    }
    await expect(
      checkinsApi.create(
        { memberId: blocked.member.id, overrideBy: reception.id, overrideReason: 'x', directorPin: '1234' },
        reception,
      ),
    ).rejects.toMatchObject({ code: 'pin_locked' })
  })
})

describe('9. trener faqat o‘z doirasini ko‘radi', () => {
  it('trener a’zolar ro‘yxatida faqat o‘z mijozlarini ko‘radi', async () => {
    const all = await membersApi.list(trainerA)
    expect(all.length).toBeGreaterThan(0)
    expect(all.every((i) => i.member.trainerId === 'tr_1')).toBe(true)
  })

  it('trener begona darsga a’zo qo‘sha olmaydi va davomat yozolmaydi', async () => {
    const sessions = await scheduleApi.sessions('2000-01-01', '2100-01-01', 'tr_2', director)
    const foreign = sessions[0]
    const ownClient = (await membersApi.list(trainerA))[0].member

    await expect(
      scheduleApi.enroll(foreign.id, ownClient, trainerA),
    ).rejects.toMatchObject({ code: 'forbidden_trainer' })

    await expect(
      scheduleApi.saveAttendance(
        foreign.id,
        [{ id: 'x', sessionId: foreign.id, memberId: ownClient.id, memberName: ownClient.fullName, status: 'present' }],
        trainerA,
      ),
    ).rejects.toMatchObject({ code: 'forbidden_trainer' })
  })
})

describe('12. jadval dublikatlari', () => {
  it('bitta shablon qo‘shilganda bir xil slot ikki marta yaratilmaydi', async () => {
    const slot = (s: { scheduleId: string; sessionDate: string; startTime: string }) =>
      `${s.scheduleId}|${s.sessionDate}|${s.startTime}`
    const before = new Set(getDB().classSessions.map(slot))

    await scheduleApi.createSchedule(
      { trainerId: 'tr_1', title: 'ZZZ', dayOfWeek: 3, startTime: '19:00', durationMin: 60, capacity: 10 },
      director,
    )

    const rows = getDB().classSessions
    expect(rows.length).toBe(new Set(rows.map(slot)).size)
    expect(rows.every((s) => before.has(slot(s)) || s.title === 'ZZZ')).toBe(true)
  })
})

describe('14. POS bekor qilish direktor huquqi bilan', () => {
  it('resepshn POS sotuvini bevosita bekor qila olmaydi', async () => {
    const { productsApi, salesApi } = await import('@/api/shop')
    const shift = await cashboxApi.currentShift()
    if (!shift) await cashboxApi.openShift(0, director)
    const product = (await productsApi.list())[0]
    const sale = await salesApi.checkout(
      { lines: [{ productId: product.id, quantity: 1 }], splits: [{ method: 'cash', amount: product.price }] },
      reception,
    )
    await expect(
      salesApi.voidSale(sale.id, 'xato', reception),
    ).rejects.toMatchObject({ code: 'forbidden' })
  })
})

describe('13. aktorsiz yozuv amallari rad etiladi', () => {
  it('saveAttendance aktorsiz chaqirilmaydi', async () => {
    const sessions = await scheduleApi.sessions('2000-01-01', '2100-01-01', undefined, director)
    // @ts-expect-error ataylab aktorsiz chaqirilmoqda
    await expect(scheduleApi.saveAttendance(sessions[0].id, [])).rejects.toBeTruthy()
  })
})

