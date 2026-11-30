/**
 * Mijoz (a'zo) kabineti API'si.
 *
 * MUHIM XAVFSIZLIK QOIDASI: bu yerdagi barcha funksiyalar `memberId` ni
 * faqat sessiyadagi foydalanuvchidan oladi — hech qachon URL yoki so'rovdan
 * emas. Shu bilan mijoz boshqa a'zoning ma'lumotini so'ray olmaydi.
 */
import type {
  CheckIn,
  ClassSession,
  Freeze,
  Member,
  Payment,
  PaymentMethod,
  Subscription,
  TariffPlan,
  Trainer,
  User,
} from '@/shared/types'
import { getDB, mutate, type UserRecord } from '@/api/db'
import { addDays, daysBetween, d, nowIso, today } from '@/shared/lib/date'
import { normalizePhone, sleep, uid, hashSecret, verifySecret } from '@/shared/lib/utils'
import { debt, deriveStatus, pickPrimarySubscription } from '@/api/domain'
import { ApiError } from '@/api/errors'
import { assertMember } from '@/api/guard'

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

/** Sessiyadagi mijozning memberId'sini oladi (bo'lmasa — xato) */
function requireMemberId(actor: User): string {
  return assertMember(actor).memberId!
}

export interface PortalSubscriptionView extends Subscription {
  daysLeft: number | null
  debtAmount: number
  isExpiring: boolean
  allowedFrom?: string
  allowedTo?: string
}

export interface PortalHome {
  member: Member
  active: PortalSubscriptionView | null
  upcoming: PortalSubscriptionView | null
  allSubscriptions: PortalSubscriptionView[]
  debtTotal: number
  visitsThisMonth: number
  lastVisit: string | null
  inGym: boolean
  nextSession: { session: ClassSession; trainerName: string } | null
  expiringWarning: boolean
}

export const portalApi = {
  /** Bosh sahifa: joriy abonement, qarz, tashriflar, keyingi dars */
  async home(actor: User): Promise<PortalHome> {
    await sleep(200)
    const memberId = requireMemberId(actor)
    const db = getDB()
    const member = db.members.find((m) => m.id === memberId)
    if (!member) throw new ApiError('not_found', 'Member not found')

    const own = db.subscriptions.filter((s) => s.memberId === memberId)
    const view = (s: Subscription): PortalSubscriptionView => {
      const tariff = db.tariffs.find((t) => t.id === s.tariffId)
      const left = s.endDate ? daysBetween(today(), s.endDate) : null
      const st = deriveStatus(s, db.settings)
      const visitsLeft = s.remainingVisits
      return {
        ...s,
        status: st,
        daysLeft: left,
        debtAmount: debt(s),
        isExpiring:
          st === 'active' &&
          ((left !== null && left <= db.settings.expiringDays) ||
            (visitsLeft !== null && visitsLeft <= db.settings.expiringVisits)),
        allowedFrom: tariff?.allowedFrom,
        allowedTo: tariff?.allowedTo,
      }
    }
    const all = own.map(view)
    const primary = pickPrimarySubscription(own, db.settings)
    const active = primary ? view(primary) : null

    const upcomingSub = all
      .filter((s) => s.id !== active?.id && s.status !== 'cancelled')
      .sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999'))[0]

    const monthStart = today().slice(0, 7)
    const myVisits = db.checkIns.filter(
      (c) => c.memberId === memberId && !c.isCancelled,
    )
    const visitsThisMonth = myVisits.filter((c) => d(c.checkedInAt).format('YYYY-MM') === monthStart).length
    const lastVisit = myVisits.length
      ? [...myVisits].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))[0].checkedInAt
      : null
    const inGym = myVisits.some((c) => !c.checkedOutAt)

    const todayStr = today()
    const upcomingSessions = db.classSessions
      .filter((s) => s.sessionDate >= todayStr && s.status === 'scheduled')
      .sort((a, b) => (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime))
    const next = upcomingSessions[0]
    const nextSession = next
      ? {
          session: next,
          trainerName: db.trainers.find((t) => t.id === next.trainerId)?.fullName ?? '—',
        }
      : null

    return clone({
      member,
      active,
      upcoming: upcomingSub ?? null,
      allSubscriptions: all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      debtTotal: all.reduce((sum, s) => sum + s.debtAmount, 0),
      visitsThisMonth,
      lastVisit,
      inGym,
      nextSession,
      expiringWarning: !!active?.isExpiring,
    })
  },

  async subscriptions(actor: User): Promise<PortalSubscriptionView[]> {
    await sleep(160)
    const memberId = requireMemberId(actor)
    const db = getDB()
    return clone(
      db.subscriptions
        .filter((s) => s.memberId === memberId)
        .map((s) => {
          const left = s.endDate ? daysBetween(today(), s.endDate) : null
          const st = deriveStatus(s, db.settings)
          return {
            ...s,
            status: st,
            daysLeft: left,
            debtAmount: debt(s),
            isExpiring:
              st === 'active' &&
              ((left !== null && left <= db.settings.expiringDays) ||
                (s.remainingVisits !== null && s.remainingVisits <= db.settings.expiringVisits)),
          }
        })
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    )
  },

  async payments(actor: User): Promise<Payment[]> {
    await sleep(160)
    const memberId = requireMemberId(actor)
    const db = getDB()
    return clone(
      db.payments
        .filter((p) => p.memberId === memberId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  async visits(actor: User): Promise<CheckIn[]> {
    await sleep(160)
    const memberId = requireMemberId(actor)
    const db = getDB()
    return clone(
      db.checkIns
        .filter((c) => c.memberId === memberId)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))
        .slice(0, 100),
    )
  },

  async freezes(actor: User): Promise<Freeze[]> {
    await sleep(140)
    const memberId = requireMemberId(actor)
    return clone(getDB().freezes.filter((f) => f.memberId === memberId))
  },

  /** Faol tariflar — mijoz narxlarni ko'radi (sotib olish emas, faqat ko'rish) */
  async tariffs(): Promise<TariffPlan[]> {
    await sleep(140)
    return clone(getDB().tariffs.filter((t) => t.isActive))
  },

  async schedule(): Promise<Array<{ session: ClassSession; trainerName: string; enrolled: boolean }>> {
    await sleep(180)
    const db = getDB()
    const from = today()
    const to = addDays(from, 13)
    const sessions = db.classSessions
      .filter((s) => s.sessionDate >= from && s.sessionDate <= to && s.status !== 'cancelled')
      .sort((a, b) => (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime))
    return clone(
      sessions.map((s) => ({
        session: s,
        trainerName: db.trainers.find((t) => t.id === s.trainerId)?.fullName ?? '—',
        enrolled: false,
      })),
    )
  },

  async trainers(): Promise<Trainer[]> {
    await sleep(140)
    return clone(getDB().trainers.filter((t) => t.isActive))
  },

  /**
   * Mijoz o'zi tarifga "so'rov" qoldiradi — abonement DARHOL yaratilmaydi.
   * Haqiqiy faollashtirish va to'lov resepshnda amalga oshiriladi (kassa nazorati).
   * Bu mijozning o'ziga bepul abonement yozib olishini to'liq yopadi.
   */
  async requestTariff(
    actor: User,
    input: { tariffId: string; startMode: 'today' | 'first_visit'; phone?: string; note?: string },
  ): Promise<{ requestId: string }> {
    await sleep(240)
    const memberId = requireMemberId(actor)
    return mutate((db) => {
      const member = db.members.find((m) => m.id === memberId)
      if (!member) throw new ApiError('not_found', 'Member not found')
      const tariff = db.tariffs.find((t) => t.id === input.tariffId && t.isActive)
      if (!tariff) throw new ApiError('not_found', 'Tariff not found')

      if (input.phone?.trim()) {
        const normalized = normalizePhone(input.phone)
        if (!normalized) throw new ApiError('invalid_phone', 'Telefon formati xato')
        if (db.members.some((x) => x.id !== memberId && x.phone === normalized)) {
          throw new ApiError('duplicate_phone', 'Bu telefon band')
        }
        member.phone = normalized
      }

      const requestId = uid('req')
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'portal.tariff_request',
        entityType: 'member',
        entityId: memberId,
        newValue: JSON.stringify({
          requestId,
          tariffId: tariff.id,
          tariffName: tariff.name,
          startMode: input.startMode,
          note: input.note ?? '',
        }),
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return { requestId }
    })
  },

  /** Mijoz o'z profilini (ism, telefon, rasm) yangilay oladi — boshqasini emas */
  async updateProfile(
    actor: User,
    patch: { fullName?: string; phone?: string; photoUrl?: string },
  ): Promise<Member> {
    await sleep(200)
    const memberId = requireMemberId(actor)
    return mutate((db) => {
      const m = db.members.find((x) => x.id === memberId)
      if (!m) throw new ApiError('not_found', 'Member not found')
      if (patch.phone) {
        const normalized = normalizePhone(patch.phone)
        if (!normalized) throw new ApiError('invalid_phone', 'Invalid phone')
        if (db.members.some((x) => x.id !== memberId && x.phone === normalized)) {
          throw new ApiError('duplicate_phone', 'Phone exists')
        }
        m.phone = normalized
      }
      if (patch.fullName && patch.fullName.trim().length >= 3) m.fullName = patch.fullName.trim()
      if (patch.photoUrl !== undefined) m.photoUrl = patch.photoUrl
      const user = db.users.find((u) => u.id === actor.id)
      if (user) {
        user.fullName = m.fullName
        user.phone = m.phone
        if (patch.photoUrl !== undefined) user.photoUrl = patch.photoUrl
      }
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'member.self_update',
        entityType: 'member',
        entityId: m.id,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(m)
    })
  },

  /** Parolni o'zgartirish */
  async changePassword(actor: User, currentPassword: string, newPassword: string): Promise<void> {
    await sleep(240)
    requireMemberId(actor)
    if (newPassword.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    mutate((db) => {
      const rec = db.users.find((u) => u.id === actor.id) as UserRecord | undefined
      if (!rec) throw new ApiError('not_found', 'User not found')
      if (!verifySecret(currentPassword, rec.password)) {
        throw new ApiError('wrong_password', 'Eski parol xato')
      }
      rec.password = hashSecret(newPassword)
    })
  },
}

export type { PaymentMethod }

