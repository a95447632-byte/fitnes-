import type { CheckInResult, Member, Settings, Subscription, SubscriptionStatus } from '@/shared/types'
import { dayjs, daysBetween, d, today, TZ } from '@/shared/lib/date'

/** Abonementning haqiqiy holatini vaqtga qarab qayta hisoblaydi */
export function deriveStatus(sub: Subscription, settings: Settings): SubscriptionStatus {
  if (sub.status === 'cancelled') return 'cancelled'
  if (sub.awaitingDiscountApproval) return 'pending'
  if (sub.status === 'frozen') return 'frozen'
  if (!sub.startDate) return 'pending'
  if (sub.remainingVisits !== null && sub.remainingVisits <= 0) return 'exhausted'
  const left = daysBetween(today(), sub.endDate ?? sub.startDate)
  if (left < 0) return 'expired'
  void settings
  return 'active'
}

export function isExpiring(sub: Subscription, settings: Settings): boolean {
  if (deriveStatus(sub, settings) !== 'active') return false
  const left = sub.endDate ? daysBetween(today(), sub.endDate) : null
  if (left !== null && left <= settings.expiringDays) return true
  if (sub.remainingVisits !== null && sub.remainingVisits <= settings.expiringVisits) return true
  return false
}

export function debt(sub: Subscription): number {
  return Math.max(0, sub.totalPrice - sub.paidAmount)
}

/** Muddati o'tgan qarz (debtTermDays'dan keyin) */
export function debtOverdue(sub: Subscription): boolean {
  const dbt = debt(sub)
  if (dbt <= 0) return false
  if (!sub.debtDueDate) return false
  return daysBetween(today(), sub.debtDueDate) < 0
}

export function pickPrimarySubscription(subs: Subscription[], settings: Settings): Subscription | null {
  if (!subs.length) return null
  const rank: Record<string, number> = {
    active: 0,
    frozen: 1,
    pending: 2,
    exhausted: 3,
    expired: 4,
    cancelled: 5,
  }
  // Check-in'da avval tugaydigani ishlatiladi → eng kichik endDate
  const sorted = [...subs].sort((a, b) => {
    const ra = rank[deriveStatus(a, settings)] ?? 9
    const rb = rank[deriveStatus(b, settings)] ?? 9
    if (ra !== rb) return ra - rb
    if (a.endDate && b.endDate) return a.endDate.localeCompare(b.endDate)
    return 0
  })
  return sorted[0]
}

export interface CheckInEvaluation {
  result: CheckInResult
  reasonCode: string | null
  subscription: Subscription | null
  debt: number
  daysLeft: number | null
  visitsLeft: number | null
  isRepeat: boolean
  blocksEntry: boolean
}

export interface EvaluatorInput {
  member: Member
  subscriptions: Subscription[]
  settings: Settings
  tariffAllowed?: { from?: string; to?: string } | null
  recentCheckIns: Array<{ memberId: string; checkedInAt: string }>
}

/**
 * Check-in qoidasi (TZ 4-bo'lim):
 *  yashil — kirish mumkin
 *  sariq  — qarzi bor, lekin ruxsat
 *  qizil  — bloklangan (sabab yoziladi)
 */
export function evaluateCheckIn(input: EvaluatorInput): CheckInEvaluation {
  const { member, subscriptions, settings, tariffAllowed, recentCheckIns } = input
  const own = subscriptions.filter((s) => s.memberId === member.id)
  const sub = pickPrimarySubscription(own, settings)

  const base: CheckInEvaluation = {
    result: 'red',
    reasonCode: 'no_active_subscription',
    subscription: sub,
    debt: sub ? debt(sub) : 0,
    daysLeft: null,
    visitsLeft: null,
    isRepeat: false,
    blocksEntry: true,
  }
  if (!sub) return base

  const st = deriveStatus(sub, settings)
  const now = dayjs().tz(TZ)
  const hhmm = now.format('HH:mm')

  base.daysLeft = sub.endDate ? daysBetween(today(), sub.endDate) : null
  base.visitsLeft = sub.remainingVisits

  // Bloklangan a'zo umuman kira olmaydi
  if (!member.isActive) {
    return { ...base, result: 'red', reasonCode: 'reason_member_inactive', blocksEntry: true }
  }

  // Bekor qilingan abonement hech qachon kirish bermaydi (takroriy ham)
  if (st === 'cancelled') {
    return { ...base, result: 'red', reasonCode: 'reason_cancelled', blocksEntry: true }
  }

  // Takroriy kirish: `repeatVisitHours` ichida qayta kirsa tashrif ayirilmaydi
  const cutoff = now.subtract(settings.repeatVisitHours, 'hour')
  const repeat = recentCheckIns.some(
    (c) => c.memberId === member.id && d(c.checkedInAt).isAfter(cutoff),
  )
  if (repeat && (st === 'active' || st === 'exhausted' || st === 'expired')) {
    return {
      ...base,
      result: 'green',
      reasonCode: null,
      isRepeat: true,
      blocksEntry: false,
    }
  }

  if (sub.awaitingDiscountApproval) return { ...base, reasonCode: 'reason_discount_pending' }
  if (st === 'frozen') return { ...base, reasonCode: 'reason_frozen' }

  // Boshlanish sanasi kelajakda — abonement hali kuchga kirmagan
  if (sub.startDate && daysBetween(today(), sub.startDate) > 0) {
    return { ...base, reasonCode: 'reason_not_started' }
  }

  // "Birinchi tashrifdan" abonement: `firstVisitWaitDays` ichida faollashishi kerak.
  // Shu muddatdan keyin birinchi tashrif kelmasa — abonement kuchini yo'qotadi.
  if (!sub.startDate) {
    const soldDaysAgo = daysBetween(sub.createdAt.slice(0, 10), today())
    if (soldDaysAgo > settings.firstVisitWaitDays) {
      return { ...base, reasonCode: 'reason_first_visit_expired' }
    }
    const dbtStart = debt(sub)
    if (dbtStart > (sub.totalPrice * settings.debtAllowPercent) / 100) {
      return { ...base, reasonCode: 'reason_debt' }
    }
    return {
      ...base,
      result: dbtStart > 0 ? 'yellow' : 'green',
      reasonCode: null,
      blocksEntry: false,
    }
  }

  if (st === 'pending') return { ...base, reasonCode: 'reason_not_started' }
  if (st === 'exhausted') return { ...base, reasonCode: 'reason_visits' }
  if (st === 'expired') return { ...base, reasonCode: 'reason_expired' }

  // vaqt oralig'i
  if (tariffAllowed?.from && hhmm < tariffAllowed.from) {
    return { ...base, reasonCode: 'reason_time' }
  }
  if (tariffAllowed?.to && hhmm > tariffAllowed.to) {
    return { ...base, reasonCode: 'reason_time' }
  }

  const dbt = debt(sub)
  if (dbt > 0) {
    const overdue = debtOverdue(sub)
    const tooMuch = dbt > (sub.totalPrice * settings.debtAllowPercent) / 100
    if (overdue || tooMuch) {
      return { ...base, reasonCode: 'reason_debt' }
    }
    return { ...base, result: 'yellow', reasonCode: null, blocksEntry: false }
  }

  return { ...base, result: 'green', reasonCode: null, blocksEntry: false }
}
