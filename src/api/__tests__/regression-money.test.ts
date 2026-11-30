import { beforeEach, describe, expect, it } from 'vitest'
import { DB_KEY, getDB, resetDB } from '@/api/db'
import {
  approvalsApi,
  cashboxApi,
  membersApi,
  reportsApi,
  subscriptionsApi,
  tariffsApi,
} from '@/api/client'
import { today } from '@/shared/lib/date'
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

beforeEach(() => {
  resetDB()
})

async function freshShift(openingCash = 0) {
  const open = await cashboxApi.currentShift()
  if (open) await cashboxApi.closeShift(open.id, open.openingCash, 'seed close', director)
  return cashboxApi.openShift(openingCash, director)
}

async function sellCash(amount?: number, actor: User = director) {
  const member = (await membersApi.list(director))[0]
  const tf = (await tariffsApi.list()).find((t) => t.isActive)!
  const paid = amount ?? tf.price
  const res = await subscriptionsApi.sell(
    {
      memberId: member.member.id,
      tariffId: tf.id,
      startMode: 'today',
      discountPercent: 0,
      discountAmount: 0,
      paidNow: paid,
      splits: [{ method: 'cash', amount: paid }],
    },
    actor,
  )
  return { member, tf, res }
}

describe('1. chek raqamlari noyob', () => {
  it('seeddan keyin 10 ta sotuv raqamlari takrorlanmaydi (xotirada va saqlangan JSONda)', { timeout: 60_000 }, async () => {
    await freshShift(0)
    const member = (await membersApi.list(director))[0]
    const tf = (await tariffsApi.list()).find((t) => t.isActive)!
    for (let i = 0; i < 10; i++) {
      await subscriptionsApi.sell(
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
    }

    const numbers = getDB().payments.map((p) => p.number)
    expect(numbers.length).toBe(new Set(numbers).size)

    const raw = localStorage.getItem(DB_KEY)
    expect(raw).toBeTruthy()
    const persisted = JSON.parse(raw!) as { payments: Array<{ number: string }> }
    const persistedNumbers = persisted.payments.map((p) => p.number)
    expect(persistedNumbers.length).toBe(new Set(persistedNumbers).size)
  })
})

describe('2. refund hisobotda bir marta ayiriladi', () => {
  it('450k sotuv + refund → netIncome aynan 450k kamayadi, refunds 450k', async () => {
    await freshShift(0)
    const before = await reportsApi.summary(today(), today(), director)
    const { tf, res } = await sellCash()
    const afterSale = await reportsApi.summary(today(), today(), director)
    expect(afterSale.netIncome - before.netIncome).toBe(tf.price)

    await cashboxApi.refund(res.payment!.id, 'test refund', director)
    const afterRefund = await reportsApi.summary(today(), today(), director)
    expect(afterRefund.netIncome - afterSale.netIncome).toBe(-tf.price)
    expect(afterRefund.refunds - afterSale.refunds).toBe(tf.price)
  })
})

describe('3. naqd refund kassa qoldig‘iga kiradi', () => {
  it('oldingi smenadagi to‘lov naqd qaytarilsa, yangi smena expectedCash kamayadi', async () => {
    const shiftA = await freshShift(0)
    const { tf, res } = await sellCash()
    await cashboxApi.closeShift(shiftA.id, tf.price, 'A yopildi', director)

    const shiftB = await cashboxApi.openShift(500_000, director)
    await cashboxApi.refund(res.payment!.id, 'naqd qaytarish', director)
    const closed = await cashboxApi.closeShift(shiftB.id, 50_000, 'B yopildi', director)

    expect(closed.expectedCash).toBe(50_000)
    expect(closed.difference).toBe(0)
  })
})

describe('4. yopilgan smenadagi to‘lovni bekor qilib bo‘lmaydi', () => {
  it('smena yopilgach void/refund rad etiladi', async () => {
    const shift = await freshShift(0)
    const { tf, res } = await sellCash()
    await cashboxApi.closeShift(shift.id, tf.price, 'yopildi', director)

    await expect(
      cashboxApi.voidDirect(res.payment!.id, 'kech', director),
    ).rejects.toMatchObject({ code: 'shift_closed' })
    await expect(
      cashboxApi.refund(res.payment!.id, 'kech', director),
    ).rejects.toMatchObject({ code: 'shift_closed' })

    expect(getDB().payments.find((p) => p.id === res.payment!.id)!.status).toBe('paid')
  })
})

describe('5. qarzdan ortiq to‘lov qabul qilinmaydi', () => {
  it('qarzdan katta summa rad etiladi, aniq qarz summasi o‘tadi', async () => {
    await freshShift(0)
    const debtor = (await membersApi.list(director)).find((i) => i.debt > 0)!
    const over = debtor.debt + 1_000_000

    await expect(
      cashboxApi.addPayment(
        { memberId: debtor.member.id, amount: over, method: 'cash', kind: 'debt' },
        director,
      ),
    ).rejects.toMatchObject({ code: 'overpay' })

    const exact = await cashboxApi.addPayment(
      { memberId: debtor.member.id, amount: debtor.debt, method: 'cash', kind: 'debt' },
      director,
    )
    expect(exact.amount).toBe(debtor.debt)
    const after = (await membersApi.list(director)).find((i) => i.member.id === debtor.member.id)!
    expect(after.debt).toBe(0)
  })
})

describe('6. qarz to‘lovi bekor qilinsa qarz tiklanadi', () => {
  it('void → paidAmount va qarz avvalgi holatga qaytadi', async () => {
    await freshShift(0)
    const debtor = (await membersApi.list(director)).find((i) => i.debt > 0)!
    const beforePaid = debtor.subscription!.paidAmount
    const pay = await cashboxApi.addPayment(
      { memberId: debtor.member.id, amount: debtor.debt, method: 'cash', kind: 'debt' },
      director,
    )
    const afterPay = (await membersApi.list(director)).find((i) => i.member.id === debtor.member.id)!
    expect(afterPay.debt).toBe(0)

    await cashboxApi.voidDirect(pay.id, 'xato kiritildi', director)
    const afterVoid = (await membersApi.list(director)).find((i) => i.member.id === debtor.member.id)!
    expect(afterVoid.debt).toBe(debtor.debt)
    expect(afterVoid.subscription!.paidAmount).toBe(beforePaid)
  })
})

describe('7. rad etilgan chegirma izchil holatga keladi', () => {
  it('rad etilgach payment/splits/paidAmount/totalPrice/debt mos bo‘ladi', async () => {
    await freshShift(0)
    const member = (await membersApi.list(director))[0]
    const tf = (await tariffsApi.list()).find((t) => t.isActive)!
    const paid = Math.round(tf.price * 0.7)
    const res = await subscriptionsApi.sell(
      {
        memberId: member.member.id,
        tariffId: tf.id,
        startMode: 'today',
        discountPercent: 30,
        discountAmount: 0,
        discountReason: 'test',
        paidNow: paid,
        splits: [{ method: 'cash', amount: paid }],
      },
      reception,
    )
    await approvalsApi.decide(res.approval!.id, 'rejected', 'yo‘q', director)

    const db = getDB()
    const sub = db.subscriptions.find((s) => s.id === res.subscription.id)!
    const payment = db.payments.find((p) => p.id === res.payment!.id)!

    expect(sub.totalPrice).toBe(tf.price)
    expect(sub.paidAmount).toBe(paid)
    expect(sub.totalPrice - sub.paidAmount).toBe(tf.price - paid)
    expect(sub.debtDueDate).not.toBeNull()
    expect(payment.amount).toBe(paid)
    expect(payment.splits.reduce((a, s) => a + s.amount, 0)).toBe(paid)
    expect(payment.status).toBe('paid')
  })
})
