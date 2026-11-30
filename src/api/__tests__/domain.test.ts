import { describe, expect, it } from 'vitest'
import { debt, deriveStatus, evaluateCheckIn, isExpiring } from '@/api/domain'
import { DEFAULT_SETTINGS } from '@/api/db'
import { addDays, today } from '@/shared/lib/date'
import type { Member, Subscription } from '@/shared/types'

const member: Member = {
  id: 'm_1',
  fullName: 'Test Member',
  phone: '+998901234567',
  gender: 'male',
  createdAt: new Date().toISOString(),
  isActive: true,
}

function makeSub(patch: Partial<Subscription> = {}): Subscription {
  const t = today()
  return {
    id: 'sub_1',
    memberId: 'm_1',
    tariffId: 'tf_1',
    tariffName: 'Oylik standart',
    priceSnapshot: 400000,
    discountAmount: 0,
    discountPercent: 0,
    totalPrice: 400000,
    paidAmount: 400000,
    debtDueDate: null,
    startDate: addDays(t, -5),
    endDate: addDays(t, 25),
    remainingVisits: null,
    status: 'active',
    isImported: false,
    awaitingDiscountApproval: false,
    createdAt: new Date().toISOString(),
    ...patch,
  }
}

describe('domain business rules', () => {
  it('allows green check-in for active paid subscription', () => {
    const sub = makeSub()
    const res = evaluateCheckIn({
      member,
      subscriptions: [sub],
      settings: DEFAULT_SETTINGS,
      recentCheckIns: [],
    })
    expect(res.result).toBe('green')
    expect(res.blocksEntry).toBe(false)
    expect(res.debt).toBe(0)
  })

  it('allows yellow check-in when debt is within 50% and not overdue', () => {
    const sub = makeSub({
      paidAmount: 250000,
      debtDueDate: addDays(today(), 5),
    })
    expect(debt(sub)).toBe(150000)
    const res = evaluateCheckIn({
      member,
      subscriptions: [sub],
      settings: DEFAULT_SETTINGS,
      recentCheckIns: [],
    })
    expect(res.result).toBe('yellow')
    expect(res.blocksEntry).toBe(false)
  })

  it('blocks red check-in when debt exceeds 50% or is overdue', () => {
    const tooMuchDebt = makeSub({
      paidAmount: 100000,
      debtDueDate: addDays(today(), 5),
    })
    const res1 = evaluateCheckIn({
      member,
      subscriptions: [tooMuchDebt],
      settings: DEFAULT_SETTINGS,
      recentCheckIns: [],
    })
    expect(res1.result).toBe('red')
    expect(res1.blocksEntry).toBe(true)
    expect(res1.reasonCode).toBe('reason_debt')

    const overdueDebt = makeSub({
      paidAmount: 350000,
      debtDueDate: addDays(today(), -1),
    })
    const res2 = evaluateCheckIn({
      member,
      subscriptions: [overdueDebt],
      settings: DEFAULT_SETTINGS,
      recentCheckIns: [],
    })
    expect(res2.result).toBe('red')
    expect(res2.reasonCode).toBe('reason_debt')
  })

  it('blocks frozen and expired subscriptions', () => {
    const frozen = makeSub({ status: 'frozen' })
    expect(deriveStatus(frozen, DEFAULT_SETTINGS)).toBe('frozen')
    expect(
      evaluateCheckIn({
        member,
        subscriptions: [frozen],
        settings: DEFAULT_SETTINGS,
        recentCheckIns: [],
      }).reasonCode,
    ).toBe('reason_frozen')

    const expired = makeSub({ endDate: addDays(today(), -2) })
    expect(deriveStatus(expired, DEFAULT_SETTINGS)).toBe('expired')
    expect(
      evaluateCheckIn({
        member,
        subscriptions: [expired],
        settings: DEFAULT_SETTINGS,
        recentCheckIns: [],
      }).reasonCode,
    ).toBe('reason_expired')
  })

  it('detects expiring subscriptions by days or visits', () => {
    const expiringByDays = makeSub({ endDate: addDays(today(), 2) })
    expect(isExpiring(expiringByDays, DEFAULT_SETTINGS)).toBe(true)

    const expiringByVisits = makeSub({ remainingVisits: 2 })
    expect(isExpiring(expiringByVisits, DEFAULT_SETTINGS)).toBe(true)

    const healthy = makeSub({ endDate: addDays(today(), 15), remainingVisits: 10 })
    expect(isExpiring(healthy, DEFAULT_SETTINGS)).toBe(false)
  })
})
