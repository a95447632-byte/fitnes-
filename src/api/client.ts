/**
 * Mock REST API (TZ 6-bo'lim endpoint ro'yxatiga mos).
 * Haqiqiy backend ulanganda faqat shu fayl almashtiriladi — hook'lar o'zgarmaydi.
 *
 * XAVFSIZLIK: har bir mutatsiya `assertPermission`/`assertRole` orqali
 * rolni tekshiradi (route guard'ga qo'shimcha himoya).
 */
import type {
  Approval,
  Attendance,
  AuditLog,
  CashShift,
  CheckIn,
  ClassSession,
  Expense,
  ExpenseCategory,
  Freeze,
  ImportPreview,
  Member,
  Payment,
  PaymentAllocation,
  PaymentMethod,
  PaymentSplit,
  SalaryPayment,
  Schedule,
  Settings,
  Subscription,
  SubscriptionStatus,
  TariffPlan,
  Trainer,
  User,
} from '@/shared/types'
import { getDB, mutate, persist, resetDB, type UserRecord } from '@/api/db'
import { addDays, dayjs, d, daysBetween, nowIso, today, TZ } from '@/shared/lib/date'
import { hashSecret, normalizePhone, sleep, uid, verifySecret } from '@/shared/lib/utils'
import { createJwt, decodeJwt, isJwtExpired } from '@/api/jwt'
import { httpRequest, isRemoteApiEnabled } from '@/api/http'
import { debt, deriveStatus, evaluateCheckIn, pickPrimarySubscription } from '@/api/domain'
import { ApiError } from '@/api/errors'
import { assertPermission } from '@/api/guard'

export { ApiError }

const LATENCY = 220

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

/** Asosiy smena — faqat ochiq smena; yopiq bo'lsa null */
function openShift(db: ReturnType<typeof getDB>) {
  return db.shifts.find((s) => !s.closedAt) ?? null
}

/**
 * Muzlatish kunlaridan faqat abonement amal qilayotgan davrga tushganini sanaydi.
 * Kelajakdagi (endDate'dan keyingi) muzlatish abonement muddatini uzaytirmaydi —
 * aks holda bekor qilinganda ham qo'shilgan kunlar "bepul" qolib ketadi.
 */
function frozenDaysInsidePeriod(
  freeze: Pick<Freeze, 'startDate' | 'endDate' | 'days'>,
  sub: Pick<Subscription, 'startDate' | 'endDate'>,
): number {
  if (!sub.endDate) return freeze.days
  const subStart = sub.startDate ?? '0000-01-01'
  if (freeze.endDate < subStart) return 0
  if (freeze.startDate > sub.endDate) return 0
  const from = freeze.startDate > subStart ? freeze.startDate : subStart
  const to = freeze.endDate < sub.endDate ? freeze.endDate : sub.endDate
  return Math.max(0, daysBetween(from, to) + 1)
}

/**
 * Keyingi chek raqami — hisoblagich va bazadagi eng katta raqamdan kattasi.
 * Shu bilan eski seed raqamlari bilan to'qnashuv bo'lmaydi.
 */
function nextPaymentNumber(db: ReturnType<typeof getDB>): string {
  const maxExisting = db.payments.reduce((max, p) => Math.max(max, Number(p.number) || 0), 0)
  db.counters.payment = Math.max(db.counters.payment, maxExisting) + 1
  return String(db.counters.payment).padStart(5, '0')
}

/* ---------------------------------- auth --------------------------------- */

export interface AuthResult {
  user: User
  accessToken: string
}

const ATTEMPTS_KEY = 'fitcrm.login_attempts'

type AttemptInfo = { count: number; blockedUntil: number | null }

function readAttempts(): Record<string, AttemptInfo> {
  try {
    const raw = localStorage.getItem(ATTEMPTS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, AttemptInfo>) : {}
  } catch {
    return {}
  }
}

function writeAttempts(map: Record<string, AttemptInfo>) {
  try {
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(map))
  } catch {
    /* ignore quota */
  }
}

export const authApi = {
  /**
   * Kirish — ikki yo'l:
   *  1) XODIM (direktor/resepshn/trener): faqat berilgan login + parol.
   *  2) MIJOZ (role='member'): login + parol.
   */
  async login(login: string, password: string): Promise<AuthResult> {
    await sleep(LATENCY)
    const key = login.trim().toLowerCase()
    if (/^OLYMP-/i.test(key)) {
      throw new ApiError('login_invalid', 'Token bilan ro`yxatdan o`tish')
    }
    const attempts = readAttempts()
    const attempt = attempts[key]
    if (attempt?.blockedUntil && Date.now() < attempt.blockedUntil) {
      throw new ApiError('login_locked', 'Too many attempts')
    }
    if (isRemoteApiEnabled()) {
      return httpRequest<AuthResult>('POST', '/auth/login', { login: key, password })
    }
    const db = getDB()
    const digits = key.replace(/\D/g, '')
    const rec = db.users.find((u) => {
      if (u.login.toLowerCase() === key) return true
      if (u.email && u.email.toLowerCase() === key) return true
      if (digits.length >= 9 && u.phone && u.phone.replace(/\D/g, '').endsWith(digits.slice(-9))) return true
      if (digits.length >= 9 && u.email && u.email.replace(/\D/g, '') === digits) return true
      return false
    })
    if (!rec || !verifySecret(password, rec.password) || !rec.isActive) {
      const count = (attempt?.count ?? 0) + 1
      attempts[key] = {
        count,
        blockedUntil: count >= 5 ? Date.now() + 15 * 60 * 1000 : null,
      }
      writeAttempts(attempts)
      mutate((dbx) => {
        dbx.auditLogs.unshift({
          id: uid('al'),
          userId: rec?.id ?? 'unknown',
          userName: key,
          action: 'login.failed',
          entityType: 'user',
          entityId: rec?.id ?? key,
          ip: 'local-client',
          createdAt: nowIso(),
        })
      })
      throw new ApiError('login_invalid', 'Invalid credentials')
    }
    delete attempts[key]
    writeAttempts(attempts)
    const { password: _pw, pin: _pin, ...rest } = rec
    void _pw
    void _pin
    mutate((dbx) => {
      const u = dbx.users.find((x) => x.id === rec.id)
      if (u) u.lastLogin = nowIso()
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: rec.id,
        userName: rec.fullName,
        action: 'login.success',
        entityType: 'user',
        entityId: rec.id,
        ip: 'local-client',
        createdAt: nowIso(),
      })
    })
    const user = rest as User
    return clone({ user, accessToken: createJwt(user) })
  },

  async refresh(currentToken: string): Promise<AuthResult> {
    if (isRemoteApiEnabled()) {
      return httpRequest<AuthResult>('POST', '/auth/refresh', {})
    }
    await sleep(100)
    const payload = decodeJwt(currentToken)
    if (!payload || isJwtExpired(currentToken)) {
      throw new ApiError('unauthorized', 'Token expired')
    }
    const db = getDB()
    const rec = db.users.find((u) => u.id === payload.sub && u.isActive)
    if (!rec) throw new ApiError('unauthorized', 'User not found')
    const { password: _pw, pin: _pin, ...rest } = rec
    void _pw
    void _pin
    const user = rest as User
    return clone({ user, accessToken: createJwt(user) })
  },

  async me(userId: string): Promise<User> {
    await sleep(80)
    const db = getDB()
    const rec = db.users.find((u) => u.id === userId)
    if (!rec) throw new ApiError('unauthorized', 'User not found')
    const { password: _p, ...rest } = rec
    void _p
    return clone(rest as User)
  },

  async verifyDirectorPin(pin: string): Promise<boolean> {
    await sleep(150)
    const db = getDB()
    const director = db.users.find((u) => u.role === 'director' && u.isActive)
    return verifySecret(pin, director?.pin)
  },
}

const PIN_MAX_ATTEMPTS = 5
const PIN_LOCK_MS = 15 * 60 * 1000
const PIN_ATTEMPTS_KEY = 'fitcrm.pinAttempts'

function readPinAttempts(): { count: number; blockedUntil: number | null } {
  try {
    const raw = localStorage.getItem(PIN_ATTEMPTS_KEY)
    if (!raw) return { count: 0, blockedUntil: null }
    const parsed = JSON.parse(raw) as { count?: number; blockedUntil?: number | null }
    return { count: parsed.count ?? 0, blockedUntil: parsed.blockedUntil ?? null }
  } catch {
    return { count: 0, blockedUntil: null }
  }
}

function writePinAttempts(v: { count: number; blockedUntil: number | null }) {
  try {
    localStorage.setItem(PIN_ATTEMPTS_KEY, JSON.stringify(v))
  } catch {
    /* storage to'lgan bo'lsa ham login bloklanmasin */
  }
}

/** Direktor PINini tekshiradi; urinishlar cheklangan (brute-force himoyasi) */
async function assertDirectorPin(pin?: string): Promise<void> {
  const state = readPinAttempts()
  if (state.blockedUntil && Date.now() < state.blockedUntil) {
    throw new ApiError('pin_locked', 'PIN vaqtincha bloklangan — 15 daqiqadan keyin urinib ko`ring')
  }
  const clean = (pin ?? '').trim()
  const ok = clean.length > 0 && (await authApi.verifyDirectorPin(clean))
  if (!ok) {
    const count = state.count + 1
    writePinAttempts({
      count,
      blockedUntil: count >= PIN_MAX_ATTEMPTS ? Date.now() + PIN_LOCK_MS : null,
    })
    if (count >= PIN_MAX_ATTEMPTS) {
      throw new ApiError('pin_locked', 'PIN vaqtincha bloklangan — 15 daqiqadan keyin urinib ko`ring')
    }
    throw new ApiError('invalid_pin', 'PIN noto`g`ri')
  }
  writePinAttempts({ count: 0, blockedUntil: null })
}

/* --------------------------------- members -------------------------------- */

export interface MemberListItem {
  member: Member
  subscription: Subscription | null
  debt: number
  status: SubscriptionStatus | 'no_sub' | 'expiring' | 'debtor'
  endDate: string | null
  daysLeft: number | null
  visitsLeft: number | null
  tariffName: string | null
}

export const membersApi = {
  async list(actor?: User): Promise<MemberListItem[]> {
    await sleep(LATENCY)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    // Trener faqat o'ziga biriktirilgan mijozlarni ko'radi
    const scoped =
      actor?.role === 'trainer' && actor.trainerId
        ? db.members.filter((m) => m.trainerId === actor.trainerId)
        : db.members
    const items = scoped.map((m) => {
      const own = db.subscriptions.filter((s) => s.memberId === m.id)
      const sub = pickPrimarySubscription(own, db.settings)
      let status: MemberListItem['status'] = 'no_sub'
      if (sub) {
        const st = deriveStatus(sub, db.settings)
        const dbt = debt(sub)
        const left = sub.endDate ? daysBetween(today(), sub.endDate) : null
        const expiring =
          st === 'active' &&
          ((left !== null && left <= db.settings.expiringDays) ||
            (sub.remainingVisits !== null && sub.remainingVisits <= db.settings.expiringVisits))
        status = expiring ? 'expiring' : st
        if (dbt > 0 && (status === 'active' || status === 'expiring')) status = 'debtor'
      }
      return {
        member: m,
        subscription: sub,
        debt: sub ? debt(sub) : 0,
        status,
        endDate: sub?.endDate ?? null,
        daysLeft: sub?.endDate ? daysBetween(today(), sub.endDate) : null,
        visitsLeft: sub?.remainingVisits ?? null,
        tariffName: sub?.tariffName ?? null,
      }
    })
    return clone(items)
  },

  async get(id: string, actor?: User): Promise<Member> {
    await sleep(150)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    const m = db.members.find((x) => x.id === id)
    if (!m) throw new ApiError('not_found', 'Member not found')
    return clone(m)
  },

  async create(input: Omit<Member, 'id' | 'createdAt' | 'isActive'>, actor?: User): Promise<Member> {
    await sleep(LATENCY)
    if (actor) assertPermission(actor, 'members.create')
    const normalized = normalizePhone(input.phone)
    if (!normalized) throw new ApiError('invalid_phone', 'Invalid phone')
    const db = getDB()
    if (db.members.some((m) => m.phone === normalized)) {
      throw new ApiError('duplicate_phone', 'Phone exists')
    }
    return mutate((dbx) => {
      const member: Member = {
        ...input,
        phone: normalized,
        id: uid('m'),
        createdAt: nowIso(),
        isActive: true,
      }
      dbx.members.unshift(member)
      dbx.counters.member += 1
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor?.id ?? 'system',
        userName: actor?.fullName ?? 'system',
        action: 'member.create',
        entityType: 'member',
        entityId: member.id,
        newValue: member.fullName,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(member)
    })
  },

  async update(id: string, patch: Partial<Member>, actor?: User): Promise<Member> {
    await sleep(LATENCY)
    if (actor) assertPermission(actor, 'members.edit')
    return mutate((dbx) => {
      const m = dbx.members.find((x) => x.id === id)
      if (!m) throw new ApiError('not_found', 'Member not found')
      if (patch.phone) {
        const normalized = normalizePhone(patch.phone)
        if (!normalized) throw new ApiError('invalid_phone', 'Invalid phone')
        if (dbx.members.some((x) => x.id !== id && x.phone === normalized)) {
          throw new ApiError('duplicate_phone', 'Phone exists')
        }
        patch.phone = normalized
      }
      const before = { ...m }
      Object.assign(m, patch)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor?.id ?? 'system',
        userName: actor?.fullName ?? 'system',
        action: 'member.update',
        entityType: 'member',
        entityId: m.id,
        oldValue: JSON.stringify({ fullName: before.fullName, phone: before.phone }),
        newValue: JSON.stringify({ fullName: m.fullName, phone: m.phone }),
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(m)
    })
  },

  async subscriptions(memberId: string, actor?: User): Promise<Subscription[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    return clone(
      db.subscriptions
        .filter((s) => s.memberId === memberId)
        .map((s) => ({ ...s, status: deriveStatus(s, db.settings) })),
    )
  },

  async payments(memberId: string, actor?: User): Promise<Payment[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    return clone(db.payments.filter((p) => p.memberId === memberId))
  },

  async visits(memberId: string, actor?: User): Promise<CheckIn[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    return clone(
      db.checkIns
        .filter((c) => c.memberId === memberId)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))
        .slice(0, 50),
    )
  },

  async freezes(memberId: string, actor?: User): Promise<Freeze[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'members.view')
    const db = getDB()
    return clone(db.freezes.filter((f) => f.memberId === memberId))
  },
}

/* --------------------------------- tariffs -------------------------------- */

export const tariffsApi = {
  async list(): Promise<TariffPlan[]> {
    await sleep(120)
    return clone(getDB().tariffs)
  },
  async create(input: Omit<TariffPlan, 'id'>, actor?: User): Promise<TariffPlan> {
    await sleep(LATENCY)
    if (actor) assertPermission(actor, 'tariffs.manage')
    return mutate((db) => {
      const t: TariffPlan = { ...input, id: uid('tf') }
      db.tariffs.unshift(t)
      return clone(t)
    })
  },
  async update(id: string, patch: Partial<TariffPlan>, actor?: User): Promise<TariffPlan> {
    await sleep(LATENCY)
    if (actor) assertPermission(actor, 'tariffs.manage')
    return mutate((db) => {
      const t = db.tariffs.find((x) => x.id === id)
      if (!t) throw new ApiError('not_found', 'Tariff not found')
      const oldPrice = t.price
      Object.assign(t, patch)
      if (patch.price !== undefined && patch.price !== oldPrice) {
        db.auditLogs.unshift({
          id: uid('al'),
          userId: actor?.id ?? 'system',
          userName: actor?.fullName ?? 'system',
          action: 'tariff.price',
          entityType: 'tariff',
          entityId: id,
          oldValue: String(oldPrice),
          newValue: String(patch.price),
          ip: 'local-client',
          createdAt: nowIso(),
        })
      }
      return clone(t)
    })
  },
  async soldCount(tariffId: string): Promise<number> {
    const db = getDB()
    return db.subscriptions.filter((s) => s.tariffId === tariffId).length
  },
}

/* ------------------------------ subscriptions ----------------------------- */

export interface SellSubscriptionInput {
  memberId: string
  tariffId: string
  startMode: 'today' | 'first_visit'
  discountPercent: number
  discountAmount: number
  discountReason?: string
  paidNow: number
  splits: PaymentSplit[]
  debtDueDate?: string | null
  note?: string
}

export interface SellResult {
  subscription: Subscription
  payment: Payment | null
  approval: Approval | null
}

export const subscriptionsApi = {
  async sell(input: SellSubscriptionInput, actor: User): Promise<SellResult> {
    await sleep(320)
    assertPermission(actor, 'subscriptions.sell')
    const db = getDB()
    const member = db.members.find((m) => m.id === input.memberId)
    if (!member) throw new ApiError('not_found', 'Member not found')
    const tariff = db.tariffs.find((t) => t.id === input.tariffId)
    if (!tariff) throw new ApiError('not_found', 'Tariff not found')
    if (!tariff.isActive) throw new ApiError('tariff_inactive', 'Tariff is inactive')

    const price = tariff.price
    const discountValue = Math.max(
      0,
      Math.min(price, Math.round((price * Math.max(0, input.discountPercent)) / 100) + Math.max(0, input.discountAmount)),
    )
    const totalPrice = Math.max(0, price - discountValue)
    const paid = Math.max(0, Math.min(input.paidNow, totalPrice))

    const splitsTotal = input.splits.reduce((s, x) => s + x.amount, 0)
    if (paid > 0 && Math.abs(splitsTotal - paid) > 1) {
      throw new ApiError('amount_mismatch', 'To`lov summasi mos emas')
    }

    // Chegirma limiti — percent VA summa ikkisi ham tekshiriladi
    const discountPercentOfPrice = price > 0 ? (discountValue / price) * 100 : 0
    const exceedsLimit =
      actor.role !== 'director' &&
      (input.discountPercent > db.settings.receptionDiscountLimit ||
        discountPercentOfPrice > db.settings.receptionDiscountLimit)
    const awaiting = exceedsLimit && discountValue > 0

    if (awaiting && !input.discountReason?.trim()) {
      throw new ApiError('discount_reason', 'Chegirma sababi kerak')
    }

    const startDate = input.startMode === 'today' ? today() : null
    const endDate = startDate && tariff.durationDays ? addDays(startDate, tariff.durationDays) : null

    // Muzlatish/tasdiqsiz smenasiz to'lovni bloklaymiz (to'lov faqat ochiq smenada)
    if (paid > 0 && !openShift(db)) {
      throw new ApiError('no_shift', 'Smena ochilmagan — to`lov qabul qilib bo`lmaydi')
    }

    return mutate((dbx) => {
      const sub: Subscription = {
        id: uid('s'),
        memberId: input.memberId,
        tariffId: tariff.id,
        tariffName: tariff.name,
        priceSnapshot: price,
        discountAmount: discountValue,
        discountPercent: input.discountPercent,
        discountReason: input.discountReason,
        totalPrice,
        paidAmount: paid,
        debtDueDate: paid < totalPrice ? (input.debtDueDate ?? addDays(today(), dbx.settings.debtTermDays)) : null,
        startDate,
        endDate,
        remainingVisits: tariff.visitsLimit,
        status: awaiting ? 'pending' : startDate ? 'active' : 'pending',
        isImported: false,
        awaitingDiscountApproval: awaiting,
        createdAt: nowIso(),
        note: input.note,
      }
      dbx.subscriptions.unshift(sub)

      let approval: Approval | null = null
      if (awaiting) {
        approval = {
          id: uid('ap'),
          type: 'discount',
          status: 'pending',
          memberId: input.memberId,
          memberName: dbx.members.find((m) => m.id === input.memberId)?.fullName,
          subscriptionId: sub.id,
          amount: discountValue,
          discountPercent: input.discountPercent,
          reason: input.discountReason ?? '',
          requestedBy: actor.id,
          requestedByName: actor.fullName,
          requestedAt: nowIso(),
        }
        dbx.approvals.unshift(approval)
        sub.approvalId = approval.id
      }

      let payment: Payment | null = null
      if (paid > 0) {
        const shift = openShift(dbx)
        payment = {
          id: uid('p'),
          number: nextPaymentNumber(dbx),
          shiftId: shift?.id ?? null,
          memberId: input.memberId,
          subscriptionId: sub.id,
          amount: paid,
          splits: input.splits.length ? input.splits : [{ method: 'cash', amount: paid }],
          method: input.splits[0]?.method ?? 'cash',
          status: 'paid',
          kind: 'subscription',
          createdBy: actor.id,
          createdAt: nowIso(),
        }
        dbx.payments.unshift(payment)
        dbx.auditLogs.unshift({
          id: uid('al'),
          userId: actor.id,
          userName: actor.fullName,
          action: 'payment.create',
          entityType: 'payment',
          entityId: payment.id,
          newValue: String(paid),
          ip: 'local-client',
          createdAt: nowIso(),
        })
        if (discountValue > 0) {
          dbx.auditLogs.unshift({
            id: uid('al'),
            userId: actor.id,
            userName: actor.fullName,
            action: 'discount.apply',
            entityType: 'subscription',
            entityId: sub.id,
            newValue: `${input.discountPercent}% / ${discountValue}`,
            ip: 'local-client',
            createdAt: nowIso(),
          })
        }
      }
      return clone({ subscription: sub, payment, approval })
    })
  },

  async freeze(
    input: { subscriptionId: string; startDate: string; days: number; reason: string },
    actor: User,
  ): Promise<{ freeze: Freeze; subscription: Subscription }> {
    await sleep(260)
    assertPermission(actor, 'subscriptions.freeze')
    if (!input.reason?.trim()) throw new ApiError('freeze_reason', 'Muzlatish sababi kerak')
    const db = getDB()
    const sub = db.subscriptions.find((s) => s.id === input.subscriptionId)
    if (!sub) throw new ApiError('not_found', 'Subscription not found')
    const st = deriveStatus(sub, db.settings)
    if (st !== 'active') throw new ApiError('freeze_not_active', 'Faqat faol abonementni muzlatish mumkin')
    if (input.days < db.settings.freezeMinDays || input.days > db.settings.freezeMaxDays) {
      throw new ApiError('freeze_days', 'Invalid days')
    }
    const used = db.freezes
      .filter((f) => f.subscriptionId === sub.id)
      .reduce((sum, f) => sum + f.days, 0)
    if (used + input.days > db.settings.freezeTotalDays) {
      throw new ApiError('freeze_total', 'Total freeze days exceeded')
    }
    return mutate((dbx) => {
      const s = dbx.subscriptions.find((x) => x.id === input.subscriptionId)!
      const freeze: Freeze = {
        id: uid('fz'),
        subscriptionId: s.id,
        memberId: s.memberId,
        startDate: input.startDate,
        endDate: addDays(input.startDate, input.days - 1),
        days: input.days,
        reason: input.reason,
        createdBy: actor.id,
        createdAt: nowIso(),
      }
      dbx.freezes.unshift(freeze)
      // Muddat uzaytiriladi — lekin faqat abonement amal qilayotgan davrga
      // tushgan kunlar hisobida (kelajakdagi muzlatish ham keyin qaytariladi)
      const extend = frozenDaysInsidePeriod(freeze, s)
      freeze.appliedDays = extend
      if (s.endDate && extend > 0) s.endDate = addDays(s.endDate, extend)
      s.status = 'frozen'
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'subscription.freeze',
        entityType: 'subscription',
        entityId: s.id,
        newValue: `${input.days} kun`,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone({ freeze, subscription: s })
    })
  },

  /** Muzlatishni muddatidan oldin tugatish — endDate faqat qolgan kunlar qaytariladi */
  async unfreeze(subscriptionId: string, actor: User): Promise<Subscription> {
    await sleep(200)
    assertPermission(actor, 'subscriptions.freeze')
    return mutate((dbx) => {
      const s = dbx.subscriptions.find((x) => x.id === subscriptionId)
      if (!s) throw new ApiError('not_found', 'Subscription not found')
      if (s.status !== 'frozen') throw new ApiError('not_frozen', 'Abonement muzlatilmagan')
      const now = today()
      // Eng so'nggi tugallanmagan muzlatish (boshlangan yoki kelajakdagi)
      const target = dbx.freezes
        .filter((f) => f.subscriptionId === s.id && f.endDate >= now)
        .sort((a, b) => b.endDate.localeCompare(a.endDate))[0]
      if (target) {
        // Abonement muddati shu muzlatish uchun `appliedDays` qadar uzaytirilgan.
        // Bekor qilinganda faqat HALI KELMAGAN kunlar qaytariladi.
        const applied = target.appliedDays ?? target.days
        const nowIsoDay = today()
        const notYetStarted = target.startDate > nowIsoDay
        const usedDays = notYetStarted
          ? 0
          : Math.max(0, Math.min(applied, daysBetween(target.startDate, nowIsoDay) + 1))
        const refund = Math.max(0, applied - usedDays)
        if (s.endDate && refund > 0) s.endDate = addDays(s.endDate, -refund)
        target.appliedDays = usedDays
        target.endDate = addDays(nowIsoDay, -1)
        target.days = Math.max(1, daysBetween(target.startDate, target.endDate) + 1)
      }
      s.status = 'active'
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'subscription.unfreeze',
        entityType: 'subscription',
        entityId: s.id,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(s)
    })
  },
}

/* --------------------------------- checkin -------------------------------- */

export interface CheckinLookupResult {
  candidates: Member[]
  evaluation?: ReturnType<typeof evaluateCheckIn>
  member?: Member
}

export const checkinsApi = {
  async lookup(term: string, actor?: User): Promise<CheckinLookupResult> {
    await sleep(90)
    if (actor) assertPermission(actor, 'checkin.use')
    const db = getDB()
    const q = term.trim()
    if (!q) return { candidates: [] }
    const digits = q.replace(/\D/g, '')
    const lower = q.toLowerCase()

    let found = db.members.filter((m) => !!m.cardUid && m.cardUid.toLowerCase() === lower)
    if (!found.length && digits.length >= 4) {
      found = db.members.filter((m) => m.phone.replace(/\D/g, '').endsWith(digits))
    }
    if (!found.length && digits.length >= 7) {
      found = db.members.filter((m) => m.phone.replace(/\D/g, '').includes(digits))
    }
    if (!found.length) {
      found = db.members.filter((m) => m.fullName.toLowerCase().includes(lower))
    }
    found = found.slice(0, 8)
    if (found.length === 0) return { candidates: [] }
    if (found.length > 1) return { candidates: clone(found.slice(0, 8)) }
    const member = found[0]
    const evaluation = checkinsApi.evaluate(member)
    return { candidates: clone([member]), member: clone(member), evaluation }
  },

  evaluate(member: Member) {
    const db = getDB()
    const subs = db.subscriptions.filter((s) => s.memberId === member.id)
    const sub = pickPrimarySubscription(subs, db.settings)
    const tariff = sub ? db.tariffs.find((t) => t.id === sub.tariffId) : null
    return evaluateCheckIn({
      member,
      subscriptions: subs,
      settings: db.settings,
      tariffAllowed: tariff ? { from: tariff.allowedFrom, to: tariff.allowedTo } : null,
      recentCheckIns: db.checkIns.filter((c) => c.memberId === member.id && !c.isCancelled),
    })
  },

  async create(
    input: {
      memberId: string
      overrideBy?: string
      overrideReason?: string
      directorPin?: string
    },
    actor: User,
  ): Promise<CheckIn> {
    await sleep(160)
    assertPermission(actor, 'checkin.use')
    const db = getDB()
    const member = db.members.find((m) => m.id === input.memberId)
    if (!member) throw new ApiError('not_found', 'Member not found')
    if (!member.isActive) throw new ApiError('member_inactive', 'A`zo faol emas')
    const evaluation = checkinsApi.evaluate(member)

    // Override faqat direktor PIN bilan — UI tekshirsa ham, API ham talab qiladi
    if (input.overrideReason?.trim()) {
      if (input.overrideBy !== actor.id) throw new ApiError('forbidden', 'Override aktor noto`g`ri')
      if (!evaluation.blocksEntry) throw new ApiError('override_not_needed', 'Kirish bloklanmagan')
      if (!input.directorPin?.trim()) {
        throw new ApiError('override_forbidden', 'Direktor PIN kerak')
      }
      await assertDirectorPin(input.directorPin)
    } else if (evaluation.blocksEntry) {
      throw new ApiError('checkin_blocked', 'Kirish bloklangan')
    }

    return mutate((dbx) => {
      const m = dbx.members.find((x) => x.id === input.memberId)!
      const subs = dbx.subscriptions.filter((s) => s.memberId === m.id)
      const sub = pickPrimarySubscription(subs, dbx.settings)

      if (sub && !sub.startDate) {
        const tariff = dbx.tariffs.find((t) => t.id === sub.tariffId)
        sub.startDate = today()
        sub.endDate = tariff?.durationDays ? addDays(today(), tariff.durationDays) : null
        sub.status = 'active'
      }

      if (sub?.status === 'frozen') sub.status = 'active'

      let deducted = false
      if (sub && !evaluation.isRepeat && sub.remainingVisits !== null && !input.overrideReason) {
        sub.remainingVisits = Math.max(0, sub.remainingVisits - 1)
        if (sub.remainingVisits === 0) sub.status = 'exhausted'
        deducted = true
      }

      dbx.counters.checkin += 1
      const checkin: CheckIn = {
        id: uid('ci'),
        memberId: m.id,
        memberName: m.fullName,
        subscriptionId: sub?.id ?? null,
        checkedInAt: nowIso(),
        checkedOutAt: null,
        isCancelled: false,
        result: input.overrideReason ? 'red' : evaluation.result,
        overrideBy: input.overrideBy,
        overrideReason: input.overrideReason,
        visitsLeftAfter: sub?.remainingVisits ?? null,
        visitDeducted: deducted,
      }
      dbx.checkIns.unshift(checkin)
      if (input.overrideReason) {
        dbx.auditLogs.unshift({
          id: uid('al'),
          userId: actor.id,
          userName: actor.fullName,
          action: 'checkin.override',
          entityType: 'checkin',
          entityId: checkin.id,
          newValue: input.overrideReason,
          ip: 'local-client',
          createdAt: nowIso(),
        })
      }
      return clone(checkin)
    })
  },

  async today(actor?: User): Promise<CheckIn[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'checkin.use')
    const db = getDB()
    const key = today()
    return clone(
      db.checkIns
        .filter((c) => d(c.checkedInAt).format('YYYY-MM-DD') === key && !c.isCancelled)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    )
  },

  async checkout(id: string, actor?: User): Promise<CheckIn> {
    await sleep(120)
    if (actor) assertPermission(actor, 'checkin.use')
    return mutate((dbx) => {
      const c = dbx.checkIns.find((x) => x.id === id)
      if (!c) throw new ApiError('not_found', 'Check-in not found')
      if (c.isCancelled) throw new ApiError('cancelled_visit', 'Tashrif bekor qilingan')
      if (c.checkedOutAt) throw new ApiError('already_closed', 'Tashrif allaqachon yopilgan')
      c.checkedOutAt = nowIso()
      return clone(c)
    })
  },

  /** Tashrifni bekor qilish — faqat haqiqatan ayirilgan tashrif qaytariladi */
  async cancel(id: string, actor: User): Promise<CheckIn> {
    await sleep(120)
    assertPermission(actor, 'checkin.use')
    return mutate((dbx) => {
      const c = dbx.checkIns.find((x) => x.id === id)
      if (!c) throw new ApiError('not_found', 'Check-in not found')
      if (c.isCancelled) return clone(c)
      // Takroriy kirishda limit ayirilmagan — bekor qilinsa +1 berilmaydi
      if (c.visitDeducted && !c.overrideReason && c.subscriptionId) {
        const sub = dbx.subscriptions.find((s) => s.id === c.subscriptionId)
        if (sub && sub.remainingVisits !== null) {
          sub.remainingVisits += 1
          if (sub.status === 'exhausted' && sub.remainingVisits > 0) sub.status = 'active'
        }
      }
      c.isCancelled = true
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'checkin.cancel',
        entityType: 'checkin',
        entityId: c.id,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(c)
    })
  },
}

/* --------------------------------- cashbox -------------------------------- */

export const cashboxApi = {
  async currentShift(): Promise<CashShift | null> {
    await sleep(120)
    const db = getDB()
    const shift = openShift(db)
    return shift ? clone(shift) : null
  },

  async shifts(actor: User): Promise<CashShift[]> {
    await sleep(120)
    assertPermission(actor, 'cashbox.use')
    return clone([...getDB().shifts].sort((a, b) => b.openedAt.localeCompare(a.openedAt)))
  },

  async openShift(openingCash: number, actor: User): Promise<CashShift> {
    await sleep(220)
    assertPermission(actor, 'cashbox.use')
    if (openingCash < 0) throw new ApiError('invalid_amount', 'Boshlang`ich summa manfiy bo`lmaydi')
    return mutate((dbx) => {
      if (openShift(dbx)) throw new ApiError('shift_open', 'Smena allaqachon ochiq')
      const shift: CashShift = {
        id: uid('sh'),
        openedBy: actor.id,
        openedAt: nowIso(),
        openingCash,
        expectedCash: null,
        actualCash: null,
        difference: null,
        closedAt: null,
      }
      dbx.shifts.unshift(shift)
      return clone(shift)
    })
  },

  async closeShift(id: string, actualCash: number, comment: string, actor: User): Promise<CashShift> {
    await sleep(240)
    assertPermission(actor, 'cashbox.use')
    if (actualCash < 0) throw new ApiError('invalid_amount', 'Summa manfiy bo`lmaydi')
    return mutate((dbx) => {
      const shift = dbx.shifts.find((s) => s.id === id)
      if (!shift) throw new ApiError('not_found', 'Shift not found')
      if (shift.closedAt) throw new ApiError('shift_closed', 'Smena yopilgan')
      const payments = dbx.payments.filter((p) => p.shiftId === shift.id && p.status === 'paid')
      const cashIn = payments.reduce(
        (sum, p) =>
          sum + p.splits.filter((s) => s.method === 'cash').reduce((a, s) => a + s.amount, 0),
        0,
      )
      // POS naqd savdosi ham kassaga kiradi
      const salesCash = dbx.productSales
        .filter((s) => s.shiftId === shift.id && s.status === 'paid')
        .reduce(
          (sum, s) => sum + s.splits.filter((x) => x.method === 'cash').reduce((a, x) => a + x.amount, 0),
          0,
        )
      const expected = shift.openingCash + cashIn + salesCash
      // Naqd qaytarish/bekor qilish — kassadan chiqqan pul.
      // Faqat BOSHQA smenada to'langan to'lov qaytarilsa hisobga olinadi:
      // shu smenadagi to'lov `paid` ro'yxatidan chiqib ketgani uchun `cashIn` da yo'q.
      const cashOut = dbx.payments
        .filter(
          (p) =>
            p.reversedShiftId === shift.id &&
            p.shiftId !== shift.id &&
            (p.status === 'refunded' || p.status === 'voided'),
        )
        .reduce(
          (sum, p) =>
            sum + p.splits.filter((x) => x.method === 'cash').reduce((a, x) => a + x.amount, 0),
          0,
        )
      const expectedNet = expected - cashOut
      shift.expectedCash = expectedNet
      shift.actualCash = actualCash
      shift.difference = actualCash - expectedNet
      shift.closedAt = nowIso()
      shift.closedBy = actor.id
      shift.comment = comment
      return clone(shift)
    })
  },

  async shiftPayments(shiftId: string, actor: User): Promise<Payment[]> {
    await sleep(120)
    assertPermission(actor, 'cashbox.use')
    const db = getDB()
    return clone(
      db.payments
        .filter((p) => p.shiftId === shiftId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  /** Chek — mijoz faqat o'z chekini, xodim kassa huquqi bilan ochadi */
  async payment(id: string, actor: User): Promise<Payment | null> {
    await sleep(80)
    const p = getDB().payments.find((x) => x.id === id)
    if (!p) return null
    if (actor.role === 'member') {
      if (!actor.memberId || p.memberId !== actor.memberId) {
        throw new ApiError('forbidden', 'Bu chek sizga tegishli emas')
      }
      return clone(p)
    }
    assertPermission(actor, 'cashbox.use')
    return clone(p)
  },

  async addPayment(
    input: { memberId: string; amount: number; method: PaymentMethod; kind: 'debt' | 'other'; comment?: string },
    actor: User,
  ): Promise<Payment> {
    await sleep(200)
    assertPermission(actor, 'payments.create')
    if (input.amount <= 0) throw new ApiError('invalid_amount', 'Summa noto`g`ri')
    const db = getDB()
    const member = db.members.find((m) => m.id === input.memberId)
    if (!member) throw new ApiError('not_found', 'Member not found')
    if (input.kind === 'debt') {
      const totalDebt = db.subscriptions
        .filter((s) => s.memberId === input.memberId)
        .reduce((sum, s) => sum + Math.max(0, s.totalPrice - s.paidAmount), 0)
      if (totalDebt <= 0) throw new ApiError('no_debt', 'Qarz yo`q')
      if (input.amount > totalDebt) {
        throw new ApiError('overpay', `To'lov qarzdan oshib ketdi (qarz: ${totalDebt})`)
      }
    }
    return mutate((dbx) => {
      const shift = openShift(dbx)
      if (!shift) throw new ApiError('no_shift', 'No open shift')
      const payment: Payment = {
        id: uid('p'),
        number: nextPaymentNumber(dbx),
        shiftId: shift.id,
        memberId: input.memberId,
        amount: input.amount,
        splits: [{ method: input.method, amount: input.amount }],
        method: input.method,
        status: 'paid',
        kind: input.kind,
        reason: input.comment,
        createdBy: actor.id,
        createdAt: nowIso(),
      }
      dbx.payments.unshift(payment)
      if (input.kind === 'debt') {
        const subs = dbx.subscriptions
          .filter((s) => s.memberId === input.memberId)
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        let rest = input.amount
        const allocations: PaymentAllocation[] = []
        for (const s of subs) {
          if (rest <= 0) break
          const dbt = Math.max(0, s.totalPrice - s.paidAmount)
          if (dbt <= 0) continue
          const pay = Math.min(dbt, rest)
          s.paidAmount += pay
          rest -= pay
          allocations.push({ subscriptionId: s.id, amount: pay })
          if (s.paidAmount >= s.totalPrice) s.debtDueDate = null
        }
        // Yuqorida ortiqcha to'lov bloklangan, lekin yaxlitlash qoldig'i bo'lsa yozib qo'yamiz
        if (rest > 0) throw new ApiError('overpay', "To'lov qarzdan oshib ketdi")
        payment.allocations = allocations
      }
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'payment.create',
        entityType: 'payment',
        entityId: payment.id,
        newValue: String(input.amount),
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(payment)
    })
  },

  /** Resepshn to'lovni o'chira olmaydi — faqat so'rov yuboradi */
  async requestVoid(paymentId: string, reason: string, actor: User, type: 'void' | 'refund' = 'void'): Promise<Approval> {
    await sleep(200)
    assertPermission(actor, 'payments.void')
    if (!reason.trim()) throw new ApiError('reason_required', 'Sabab kerak')
    return mutate((dbx) => {
      const p = dbx.payments.find((x) => x.id === paymentId)
      if (!p) throw new ApiError('not_found', 'Payment not found')
      if (p.status !== 'paid') throw new ApiError('bad_status', 'Faqat to`langan to`lov')
      if (dbx.approvals.some((a) => a.paymentId === p.id && a.status === 'pending')) {
        throw new ApiError('already_requested', 'So`rov allaqachon yuborilgan')
      }
      p.voidRequestedBy = actor.id
      p.voidRequestedAt = nowIso()
      const approval: Approval = {
        id: uid('ap'),
        type,
        status: 'pending',
        memberId: p.memberId,
        memberName: dbx.members.find((m) => m.id === p.memberId)?.fullName,
        paymentId: p.id,
        amount: p.amount,
        reason,
        requestedBy: actor.id,
        requestedByName: actor.fullName,
        requestedAt: nowIso(),
      }
      dbx.approvals.unshift(approval)
      return clone(approval)
    })
  },

  async voidDirect(paymentId: string, reason: string, actor: User): Promise<Payment> {
    await sleep(200)
    assertPermission(actor, 'payments.void')
    if (actor.role !== 'director') throw new ApiError('forbidden', 'Faqat direktor')
    if (!reason.trim()) throw new ApiError('reason_required', 'Sabab kerak')
    return mutate((dbx) => {
      const p = dbx.payments.find((x) => x.id === paymentId)
      if (!p) throw new ApiError('not_found', 'Payment not found')
      if (p.status !== 'paid') throw new ApiError('bad_status', 'Faqat to`langan to`lov')
      // Qaytarish faqat ochiq smenada — aks holda naqd chiqim hech qayerda hisoblanmaydi
      if (!openShift(dbx)) {
        throw new ApiError('shift_closed', 'Smena yopilgan — avval yangi smena oching')
      }
      applyPaymentReversal(dbx, p, 'voided', reason, actor.id)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'payment.void',
        entityType: 'payment',
        entityId: p.id,
        newValue: reason,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(p)
    })
  },

  async refund(paymentId: string, reason: string, actor: User): Promise<Payment> {
    await sleep(200)
    assertPermission(actor, 'payments.refund')
    if (actor.role !== 'director') throw new ApiError('forbidden', 'Faqat direktor')
    if (!reason.trim()) throw new ApiError('reason_required', 'Sabab kerak')
    return mutate((dbx) => {
      const p = dbx.payments.find((x) => x.id === paymentId)
      if (!p) throw new ApiError('not_found', 'Payment not found')
      if (p.status !== 'paid') throw new ApiError('bad_status', 'Faqat to`langan to`lov')
      if (!openShift(dbx)) {
        throw new ApiError('shift_closed', 'Smena yopilgan — avval yangi smena oching')
      }
      applyPaymentReversal(dbx, p, 'refunded', reason, actor.id)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'payment.refund',
        entityType: 'payment',
        entityId: p.id,
        newValue: reason,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(p)
    })
  },
}

/**
 * To'lovni bekor qilish/qaytarish — abonement `paidAmount` ni tuzatadi.
 * Aks holda mijozning qarzi noto'g'ri hisoblanadi.
 */
function applyPaymentReversal(
  db: ReturnType<typeof getDB>,
  payment: Payment,
  status: 'voided' | 'refunded',
  reason: string,
  actorId: string,
) {
  payment.status = status
  payment.reason = reason
  payment.approvedBy = actorId
  payment.reversedAt = nowIso()
  payment.reversedShiftId = openShift(db)?.id ?? null
  // Qarz to'lovi bir necha abonementga taqsimlangan — hammasini teskari qaytaramiz
  if (payment.allocations?.length) {
    for (const alloc of payment.allocations) {
      const sub = db.subscriptions.find((s) => s.id === alloc.subscriptionId)
      if (!sub) continue
      sub.paidAmount = Math.max(0, sub.paidAmount - alloc.amount)
      if (sub.paidAmount < sub.totalPrice && !sub.debtDueDate) {
        sub.debtDueDate = addDays(today(), db.settings.debtTermDays)
      }
    }
    return
  }
  if (payment.subscriptionId) {
    const sub = db.subscriptions.find((s) => s.id === payment.subscriptionId)
    if (sub) {
      sub.paidAmount = Math.max(0, sub.paidAmount - payment.amount)
      if (sub.paidAmount < sub.totalPrice && !sub.debtDueDate) {
        sub.debtDueDate = addDays(today(), db.settings.debtTermDays)
      }
    }
  }
}

/* -------------------------------- approvals ------------------------------- */

export const approvalsApi = {
  async list(actor?: User): Promise<Approval[]> {
    await sleep(140)
    if (actor) assertPermission(actor, 'approvals.view')
    return clone([...getDB().approvals].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)))
  },

  async decide(
    id: string,
    decision: 'approved' | 'rejected',
    note: string,
    actor: User,
  ): Promise<Approval> {
    await sleep(220)
    assertPermission(actor, 'approvals.decide')
    return mutate((dbx) => {
      const ap = dbx.approvals.find((x) => x.id === id)
      if (!ap) throw new ApiError('not_found', 'Approval not found')
      if (ap.status !== 'pending') throw new ApiError('already_decided', 'So`rov hal qilingan')
      ap.status = decision
      ap.decidedBy = actor.id
      ap.decidedByName = actor.fullName
      ap.decidedAt = nowIso()
      ap.decisionNote = note

      if (ap.type === 'discount' && ap.subscriptionId) {
        const sub = dbx.subscriptions.find((s) => s.id === ap.subscriptionId)
        if (sub) {
          sub.awaitingDiscountApproval = false
          if (decision === 'approved') {
            sub.status = sub.startDate ? 'active' : 'pending'
          } else {
            // rad etilsa — chegirma bekor, narx qayta hisoblanadi
            sub.discountAmount = 0
            sub.discountPercent = 0
            sub.discountReason = undefined
            sub.totalPrice = sub.priceSnapshot
            sub.status = sub.startDate ? 'active' : 'pending'
            const payment = dbx.payments.find(
              (p) => p.subscriptionId === sub.id && p.status === 'paid',
            )
            if (payment) {
              // To'lov haqiqatan kassaga tushgan summani saqlaydi; ortiqcha bo'lsa qisqartiramiz
              const over = Math.max(0, payment.amount - sub.totalPrice)
              if (over > 0) {
                payment.amount -= over
                payment.splits = [{ method: payment.method, amount: payment.amount }]
              }
              sub.paidAmount = Math.min(sub.paidAmount, payment.amount)
            }
            // Chegirma bekor bo'lgach qarz qayta hisoblanadi va muddati belgilanadi
            if (sub.paidAmount < sub.totalPrice) {
              sub.debtDueDate = sub.debtDueDate ?? addDays(today(), dbx.settings.debtTermDays)
            } else {
              sub.debtDueDate = null
            }
          }
        }
      }
      if ((ap.type === 'void' || ap.type === 'refund') && ap.paymentId) {
        const p = dbx.payments.find((x) => x.id === ap.paymentId)
        if (p && decision === 'approved' && p.status === 'paid') {
          applyPaymentReversal(dbx, p, ap.type === 'void' ? 'voided' : 'refunded', ap.reason, actor.id)
        }
      }
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: `approval.${decision}`,
        entityType: 'approval',
        entityId: ap.id,
        newValue: `${ap.type}: ${note}`,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(ap)
    })
  },
}

/* -------------------------------- expenses -------------------------------- */

export const expensesApi = {
  async list(actor?: User): Promise<Expense[]> {
    await sleep(140)
    if (actor) assertPermission(actor, 'expenses.view')
    return clone([...getDB().expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)))
  },
  async create(
    input: { category: ExpenseCategory; amount: number; expenseDate: string; comment: string },
    actor: User,
  ): Promise<Expense> {
    await sleep(200)
    assertPermission(actor, 'expenses.create')
    if (input.amount <= 0) throw new ApiError('invalid_amount', 'Summa noto`g`ri')
    return mutate((dbx) => {
      const e: Expense = {
        ...input,
        id: uid('e'),
        source: 'manual',
        createdBy: actor.id,
        createdAt: nowIso(),
      }
      dbx.expenses.unshift(e)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'expense.create',
        entityType: 'expense',
        entityId: e.id,
        newValue: `${input.category}: ${input.amount}`,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(e)
    })
  },
}

/* -------------------------------- schedule -------------------------------- */

/** `schedules` shablonidan `classSessions` generatsiya qiladi (idempotent) */
export function materializeSessions(
  db: ReturnType<typeof getDB>,
  weeksAhead = 2,
  onlyScheduleId?: string,
) {
  const start = dayjs().tz(TZ).startOf('isoWeek').subtract(1, 'week')
  const limit = dayjs().tz(TZ).add(weeksAhead, 'week')
  // Seed'dagi ID sxemasi boshqacha (`cs_<sch>_<hafta>`), shuning uchun
  // mavjudlikni ID emas, slot (shablon + sana + vaqt) bo'yicha tekshiramiz.
  const existing = new Set(
    db.classSessions.map((s) => `${s.scheduleId}|${s.sessionDate}|${s.startTime}`),
  )
  for (let w = 0; w <= weeksAhead + 1; w++) {
    for (const sch of db.schedules) {
      if (!sch.isActive) continue
      if (onlyScheduleId && sch.id !== onlyScheduleId) continue
      const day = start.add(w, 'week').add(sch.dayOfWeek - 1, 'day')
      if (day.isAfter(limit)) continue
      const sessionDate = day.format('YYYY-MM-DD')
      const slot = `${sch.id}|${sessionDate}|${sch.startTime}`
      if (existing.has(slot)) continue
      existing.add(slot)
      const id = `cs_${sch.id}_${day.format('YYYYMMDD')}`
      const [h, m] = sch.startTime.split(':').map(Number)
      const startAt = day.hour(h).minute(m)
      const now = dayjs().tz(TZ)
      db.classSessions.push({
        id,
        scheduleId: sch.id,
        trainerId: sch.trainerId,
        title: sch.title,
        sessionDate,
        startTime: sch.startTime,
        durationMin: sch.durationMin,
        status: startAt.isBefore(now) ? 'completed' : 'scheduled',
      })
    }
  }
}

export const scheduleApi = {
  async schedules(actor?: User): Promise<Schedule[]> {
    await sleep(120)
    if (actor) assertPermission(actor, 'schedule.view')
    const db = getDB()
    return clone(db.schedules.map((s) => ({ ...s })))
  },
  async createSchedule(input: Omit<Schedule, 'id' | 'isActive'>, actor: User): Promise<Schedule> {
    await sleep(200)
    assertPermission(actor, 'schedule.manage')
    return mutate((dbx) => {
      const s: Schedule = { ...input, id: uid('sch'), isActive: true }
      dbx.schedules.push(s)
      materializeSessions(dbx, 2, s.id)
      return clone(s)
    })
  },
  async sessions(from: string, to: string, trainerId?: string, actor?: User): Promise<ClassSession[]> {
    await sleep(140)
    if (actor) assertPermission(actor, 'schedule.view')
    const db = getDB()
    return clone(
      db.classSessions
        .filter((s) => s.sessionDate >= from && s.sessionDate <= to)
        .filter((s) => (trainerId ? s.trainerId === trainerId : true))
        .sort((a, b) => (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime)),
    )
  },
  async session(id: string): Promise<ClassSession | null> {
    await sleep(80)
    const s = getDB().classSessions.find((x) => x.id === id)
    return s ? clone(s) : null
  },
  async updateSession(id: string, patch: Partial<ClassSession>, actor?: User): Promise<ClassSession> {
    await sleep(160)
    if (actor) assertPermission(actor, 'schedule.manage')
    return mutate((dbx) => {
      const s = dbx.classSessions.find((x) => x.id === id)
      if (!s) throw new ApiError('not_found', 'Session not found')
      Object.assign(s, patch)
      return clone(s)
    })
  },
  async attendance(sessionId: string): Promise<Attendance[]> {
    await sleep(120)
    return clone(getDB().attendances.filter((a) => a.sessionId === sessionId))
  },
  async enroll(sessionId: string, member: Member, actor?: User): Promise<Attendance> {
    await sleep(160)
    if (actor) assertPermission(actor, 'attendance.mark')
    const db = getDB()
    const session = db.classSessions.find((s) => s.id === sessionId)
    if (!session) throw new ApiError('not_found', 'Session not found')
    // Trener faqat o'zi olib boradigan darsga yozadi
    if (actor?.role === 'trainer' && actor.trainerId !== session.trainerId) {
      throw new ApiError('forbidden_trainer', 'Bu dars sizga tegishli emas')
    }
    const schedule = db.schedules.find((s) => s.id === session.scheduleId)
    const capacity = schedule?.capacity ?? 0
    if (capacity > 0) {
      const count = db.attendances.filter((a) => a.sessionId === sessionId).length
      const already = db.attendances.some((a) => a.sessionId === sessionId && a.memberId === member.id)
      if (!already && count >= capacity) throw new ApiError('capacity_full', 'Dars to`lgan')
    }
    return mutate((dbx) => {
      const exists = dbx.attendances.find(
        (a) => a.sessionId === sessionId && a.memberId === member.id,
      )
      if (exists) return clone(exists)
      const a: Attendance = {
        id: uid('at'),
        sessionId,
        memberId: member.id,
        memberName: member.fullName,
        status: 'present',
      }
      dbx.attendances.push(a)
      return clone(a)
    })
  },
  async saveAttendance(sessionId: string, items: Attendance[], actor: User): Promise<Attendance[]> {
    await sleep(180)
    assertPermission(actor, 'attendance.mark')
    const db = getDB()
    const session = db.classSessions.find((s) => s.id === sessionId)
    if (!session) throw new ApiError('not_found', 'Session not found')
    // Trener faqat o'z darsining davomatini yozadi
    if (actor?.role === 'trainer' && actor.trainerId !== session.trainerId) {
      throw new ApiError('forbidden_trainer', 'Bu dars sizga tegishli emas')
    }
    return mutate((dbx) => {
      dbx.attendances = dbx.attendances.filter((a) => a.sessionId !== sessionId)
      dbx.attendances.push(...items)
      return clone(items)
    })
  },
}

/* -------------------------------- trainers -------------------------------- */

export const trainersApi = {
  async list(): Promise<Trainer[]> {
    await sleep(120)
    return clone(getDB().trainers)
  },
  async create(
    input: Omit<Trainer, 'id' | 'isActive'>,
    actor: User,
    credentials?: { login: string; password: string },
  ): Promise<Trainer> {
    await sleep(200)
    assertPermission(actor, 'trainers.manage')
    if (credentials) {
      if (credentials.password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
      if (!/^[a-z0-9._-]{3,}$/.test(credentials.login.trim().toLowerCase())) {
        throw new ApiError('invalid_login', 'Login formati xato')
      }
    }
    return mutate((dbx) => {
      const t: Trainer = { ...input, id: uid('tr'), isActive: true }
      if (credentials) {
        const login = credentials.login.trim().toLowerCase()
        if (dbx.users.some((u) => u.login.toLowerCase() === login)) {
          throw new ApiError('duplicate_login', 'Login band')
        }
        const rec: UserRecord = {
          id: uid('u'),
          fullName: input.fullName,
          login,
          password: hashSecret(credentials.password),
          role: 'trainer',
          language: 'uz',
          isActive: true,
          phone: input.phone,
          trainerId: t.id,
        }
        dbx.users.push(rec)
        t.userId = rec.id
      }
      dbx.trainers.push(t)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'trainer.create',
        entityType: 'trainer',
        entityId: t.id,
        newValue: t.fullName,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(t)
    })
  },
  async update(id: string, patch: Partial<Trainer>, actor: User): Promise<Trainer> {
    await sleep(180)
    assertPermission(actor, 'trainers.manage')
    return mutate((dbx) => {
      const t = dbx.trainers.find((x) => x.id === id)
      if (!t) throw new ApiError('not_found', 'Trainer not found')
      Object.assign(t, patch)
      return clone(t)
    })
  },
  async pendingSalaries(): Promise<SalaryPayment[]> {
    await sleep(140)
    const db = getDB()
    return clone(db.salaryPayments.filter((s) => s.status === 'pending'))
  },
  async calculate(
    input: { trainerId: string; periodFrom: string; periodTo: string },
    actor: User,
  ): Promise<SalaryPayment> {
    await sleep(220)
    assertPermission(actor, 'salaries.pay')
    return mutate((dbx) => {
      const trainer = dbx.trainers.find((t) => t.id === input.trainerId)
      if (!trainer) throw new ApiError('not_found', 'Trainer not found')
      if (
        dbx.salaryPayments.some(
          (s) =>
            s.trainerId === trainer.id &&
            s.periodFrom === input.periodFrom &&
            s.periodTo === input.periodTo,
        )
      ) {
        throw new ApiError('salary_exists', 'Bu davr uchun maosh allaqachon hisoblangan')
      }
      const sessions = dbx.classSessions.filter(
        (s) =>
          s.trainerId === input.trainerId &&
          s.status === 'completed' &&
          s.sessionDate >= input.periodFrom &&
          s.sessionDate <= input.periodTo,
      )
      // Foiz modeli — faqat shu trenerning o'z mijozlari to'lovidan
      const myMemberIds = new Set(
        dbx.members.filter((m) => m.trainerId === trainer.id).map((m) => m.id),
      )
      const income = dbx.payments
        .filter((p) => {
          const day = d(p.createdAt).format('YYYY-MM-DD')
          return (
            p.status === 'paid' &&
            myMemberIds.has(p.memberId) &&
            day >= input.periodFrom &&
            day <= input.periodTo
          )
        })
        .reduce((sum, p) => sum + p.amount, 0)
      const amount =
        trainer.payModel === 'fixed'
          ? trainer.payRate
          : trainer.payModel === 'per_session'
            ? trainer.payRate * sessions.length
            : Math.round((income * trainer.payRate) / 100)
      const payment: SalaryPayment = {
        id: uid('sal'),
        trainerId: trainer.id,
        trainerName: trainer.fullName,
        periodFrom: input.periodFrom,
        periodTo: input.periodTo,
        amount,
        sessionsCount: sessions.length,
        status: 'pending',
      }
      dbx.salaryPayments.unshift(payment)
      return clone(payment)
    })
  },
  async pay(salaryId: string, actor: User): Promise<SalaryPayment> {
    await sleep(240)
    assertPermission(actor, 'salaries.pay')
    return mutate((dbx) => {
      const s = dbx.salaryPayments.find((x) => x.id === salaryId)
      if (!s) throw new ApiError('not_found', 'Salary not found')
      if (s.status === 'paid') throw new ApiError('already_paid', 'Maosh to`langan')
      const expense: Expense = {
        id: uid('e'),
        category: 'salary',
        amount: s.amount,
        // Xarajat qaysi oylik davr uchunligi muhim — to'lov sanasi emas.
        // Aks holda oylik hisobot davrlari siljiydi.
        expenseDate: s.periodTo,
        comment: `Maosh: ${s.trainerName} (${s.periodFrom} — ${s.periodTo})`,
        source: 'salary',
        createdBy: actor.id,
        createdAt: nowIso(),
      }
      dbx.expenses.unshift(expense)
      s.status = 'paid'
      s.paidAt = nowIso()
      s.expenseId = expense.id
      return clone(s)
    })
  },
}

/* -------------------------------- reports --------------------------------- */

export interface ReportSummary {
  from: string
  to: string
  income: number
  refunds: number
  netIncome: number
  expenses: number
  netProfit: number
  productIncome: number
  productProfit: number
  cash: number
  terminal: number
  p2p: number
  byDay: Array<{ date: string; income: number; expenses: number }>
  byMethod: Array<{ method: string; amount: number }>
  byCategory: Array<{ category: string; amount: number }>
  paymentsCount: number
  salesCount: number
  checkins: number
  newMembers: number
  avgCheck: number
  debtTotal: number
}

export const reportsApi = {
  async summary(from: string, to: string, actor?: User): Promise<ReportSummary> {
    await sleep(260)
    if (actor) assertPermission(actor, 'reports.view')
    const db = getDB()
    const inRange = (iso: string) => {
      const day = d(iso).format('YYYY-MM-DD')
      return day >= from && day <= to
    }
    const payments = db.payments.filter((p) => inRange(p.createdAt))
    const paid = payments.filter((p) => p.status === 'paid')
    const refunded = payments.filter((p) => p.status === 'refunded')
    // Yalpi tushum qaytarilganlarni ham o'z ichiga oladi: pul kirmagan bo'lsa,
    // refund uni BIR MARTA ayiradi. Avval refunded `paid`dan chiqib ketib,
    // keyin yana ayirilar edi — natijada 2× kamayish.
    const grossPayments = [...paid, ...refunded]
    const sales = db.productSales.filter((s) => inRange(s.createdAt) && s.status === 'paid')

    let cash = 0
    let terminal = 0
    let p2p = 0
    for (const p of [...grossPayments, ...sales]) {
      for (const s of p.splits) {
        if (s.method === 'cash') cash += s.amount
        else if (s.method === 'terminal') terminal += s.amount
        else p2p += s.amount
      }
    }
    // Qaytarilgan to'lovlar usul bo'yicha ham ayiriladi (kassadagi naqd kamayadi)
    for (const p of refunded) {
      for (const s of p.splits) {
        if (s.method === 'cash') cash -= s.amount
        else if (s.method === 'terminal') terminal -= s.amount
        else p2p -= s.amount
      }
    }
    const refundAmount = refunded.reduce((sum, p) => sum + p.amount, 0)
    const productIncome = sales.reduce((sum, s) => sum + s.total, 0)
    const productProfit = sales.reduce((sum, s) => sum + s.profit, 0)
    const income = grossPayments.reduce((sum, p) => sum + p.amount, 0) + productIncome
    // Sof tushum: yalpi tushum − qaytarilgan summa (faqat bir marta)
    const netIncome = income - refundAmount

    const expenses = db.expenses.filter((e) => e.expenseDate >= from && e.expenseDate <= to)
    const expenseTotal = expenses.reduce((sum, e) => sum + e.amount, 0)
    const netProfit = netIncome - expenseTotal

    const days: string[] = []
    let cursor = dayjs(from)
    const end = dayjs(to)
    while (cursor.isSameOrBefore(end)) {
      days.push(cursor.format('YYYY-MM-DD'))
      cursor = cursor.add(1, 'day')
    }
    if (days.length > 62) {
      days.length = 0
      let c2 = dayjs(to).subtract(30, 'day')
      while (c2.isSameOrBefore(end)) {
        days.push(c2.format('YYYY-MM-DD'))
        c2 = c2.add(1, 'day')
      }
    }
    const byDay = days.map((day) => ({
      date: day,
      income:
        grossPayments
          .filter((p) => d(p.createdAt).format('YYYY-MM-DD') === day)
          .reduce((s, p) => s + p.amount, 0) +
        sales
          .filter((s) => d(s.createdAt).format('YYYY-MM-DD') === day)
          .reduce((s, x) => s + x.total, 0),
      expenses: expenses.filter((e) => e.expenseDate === day).reduce((s, e) => s + e.amount, 0),
    }))

    const catMap = new Map<string, number>()
    for (const e of expenses) catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount)

    const debtTotal = db.subscriptions.reduce(
      (sum, s) => sum + Math.max(0, s.totalPrice - s.paidAmount),
      0,
    )

    const checkins = db.checkIns.filter((c) => !c.isCancelled && inRange(c.checkedInAt)).length
    const newMembers = db.members.filter((m) => inRange(m.createdAt)).length
    const checks = paid.length + sales.length

    return clone({
      from,
      to,
      income,
      refunds: refundAmount,
      netIncome,
      expenses: expenseTotal,
      netProfit,
      productIncome,
      productProfit,
      cash,
      terminal,
      p2p,
      byDay,
      byMethod: [
        { method: 'cash', amount: cash },
        { method: 'terminal', amount: terminal },
        { method: 'p2p', amount: p2p },
      ],
      byCategory: [...catMap.entries()].map(([category, amount]) => ({ category, amount })),
      paymentsCount: paid.length,
      salesCount: sales.length,
      checkins,
      newMembers,
      avgCheck: checks ? Math.round(income / checks) : 0,
      debtTotal,
    })
  },

  async expiring(actor?: User): Promise<Array<MemberListItem>> {
    await sleep(180)
    const items = await membersApi.list(actor)
    return items.filter((i) => i.status === 'expiring')
  },

  async debtors(actor?: User): Promise<Array<MemberListItem>> {
    await sleep(180)
    const items = await membersApi.list(actor)
    return items.filter((i) => i.debt > 0)
  },
}

/* --------------------------- member portal access ------------------------- */

export interface PortalAccount {
  userId: string
  login: string
  isActive: boolean
  lastLogin?: string
  createdAt?: string
}

export const portalAccessApi = {
  async get(memberId: string): Promise<PortalAccount | null> {
    await sleep(120)
    const db = getDB()
    const u = db.users.find((x) => x.role === 'member' && x.memberId === memberId)
    if (!u) return null
    return clone({
      userId: u.id,
      login: u.login,
      isActive: u.isActive,
      lastLogin: u.lastLogin,
    })
  },

  async create(memberId: string, login: string, password: string, actor: User): Promise<PortalAccount> {
    await sleep(240)
    assertPermission(actor, 'members.edit')
    if (password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    return mutate((db) => {
      const member = db.members.find((m) => m.id === memberId)
      if (!member) throw new ApiError('not_found', 'Member not found')
      if (db.users.some((u) => u.role === 'member' && u.memberId === memberId)) {
        throw new ApiError('portal_exists', 'Bu a`zoga kabinet allaqachon berilgan')
      }
      const clean = login.trim().toLowerCase()
      if (!/^[a-z0-9._-]{3,}$/.test(clean)) throw new ApiError('invalid_login', 'Login formati xato')
      if (db.users.some((u) => u.login.toLowerCase() === clean)) {
        throw new ApiError('duplicate_login', 'Login band')
      }
      const rec: UserRecord = {
        id: uid('u'),
        fullName: member.fullName,
        login: clean,
        password: hashSecret(password),
        role: 'member',
        language: 'uz',
        isActive: true,
        phone: member.phone,
        memberId: member.id,
      }
      db.users.push(rec)
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'portal.access_granted',
        entityType: 'member',
        entityId: member.id,
        newValue: clean,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone({ userId: rec.id, login: rec.login, isActive: true })
    })
  },

  suggestLogin(member: Member): string {
    const digits = member.phone.replace(/\D/g, '').slice(-9)
    return digits
  },

  async setActive(memberId: string, active: boolean, actor: User): Promise<void> {
    await sleep(160)
    assertPermission(actor, 'members.edit')
    mutate((db) => {
      const u = db.users.find((x) => x.role === 'member' && x.memberId === memberId)
      if (u) u.isActive = active
    })
  },

  async resetPassword(memberId: string, password: string, actor: User): Promise<void> {
    await sleep(180)
    assertPermission(actor, 'members.edit')
    if (password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    mutate((db) => {
      const u = db.users.find((x) => x.role === 'member' && x.memberId === memberId)
      if (u) u.password = hashSecret(password)
    })
  },

  async remove(memberId: string, actor: User): Promise<void> {
    await sleep(180)
    assertPermission(actor, 'members.edit')
    mutate((db) => {
      const idx = db.users.findIndex((x) => x.role === 'member' && x.memberId === memberId)
      if (idx >= 0) db.users.splice(idx, 1)
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'portal.access_revoked',
        entityType: 'member',
        entityId: memberId,
        ip: 'local-client',
        createdAt: nowIso(),
      })
    })
  },
}

/* -------------------------------- settings -------------------------------- */

export const settingsApi = {
  async get(): Promise<Settings> {
    await sleep(100)
    return clone(getDB().settings)
  },
  async update(patch: Partial<Settings>, actor: User): Promise<Settings> {
    await sleep(180)
    assertPermission(actor, 'settings.manage')
    const numericKeys: Array<keyof Settings> = [
      'expiringDays',
      'expiringVisits',
      'receptionDiscountLimit',
      'freezeMinDays',
      'freezeMaxDays',
      'freezeTotalDays',
      'debtTermDays',
      'debtAllowPercent',
      'repeatVisitHours',
      'autoCheckoutHours',
      'firstVisitWaitDays',
    ]
    for (const k of numericKeys) {
      const v = patch[k]
      if (typeof v === 'number' && (!Number.isFinite(v) || v < 0)) {
        throw new ApiError('invalid_setting', `${k}: manfiy yoki noto'g'ri qiymat`)
      }
    }
    if (patch.receptionDiscountLimit !== undefined && patch.receptionDiscountLimit > 100) {
      throw new ApiError('invalid_setting', 'Chegirma limiti 100% dan oshmasligi kerak')
    }
    if (patch.debtAllowPercent !== undefined && patch.debtAllowPercent > 100) {
      throw new ApiError('invalid_setting', 'Qarz limiti 100% dan oshmasligi kerak')
    }
    const merged = { ...getDB().settings, ...patch }
    if (merged.freezeMinDays > merged.freezeMaxDays) {
      throw new ApiError('invalid_setting', 'Muzlatish min > max bo`lishi mumkin emas')
    }
    if (merged.freezeMaxDays > merged.freezeTotalDays) {
      throw new ApiError('invalid_setting', 'Muzlatish max > jami bo`lishi mumkin emas')
    }
    return mutate((dbx) => {
      Object.assign(dbx.settings, patch)
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'settings.update',
        entityType: 'settings',
        entityId: 'global',
        newValue: JSON.stringify(patch),
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(dbx.settings)
    })
  },
  async users(actor?: User): Promise<Array<User & { lastLogin?: string }>> {
    await sleep(120)
    if (actor) assertPermission(actor, 'users.manage')
    return clone(
      getDB().users.map((u) => {
        const { password: _p, pin: _pin, ...rest } = u as UserRecord
        void _p
        void _pin
        return rest as User & { lastLogin?: string }
      }),
    )
  },
  async createUser(
    input: {
      fullName: string
      login: string
      password: string
      role: User['role']
    },
    actor: User,
  ): Promise<User> {
    await sleep(200)
    assertPermission(actor, 'users.manage')
    if (input.password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    if (input.role === 'member') {
      throw new ApiError('invalid_role', 'Mijoz hisobi a`zo kartochkasidan beriladi')
    }
    return mutate((dbx) => {
      if (dbx.users.some((u) => u.login.toLowerCase() === input.login.toLowerCase())) {
        throw new ApiError('duplicate_login', 'Login exists')
      }
      const rec: UserRecord = {
        id: uid('u'),
        fullName: input.fullName,
        login: input.login.trim().toLowerCase(),
        password: hashSecret(input.password),
        role: input.role,
        language: 'uz',
        isActive: true,
      }
      // Trener roli uchun trainer yozuvi yaratib, bog'laymiz
      if (input.role === 'trainer') {
        const trainer: Trainer = {
          id: uid('tr'),
          userId: rec.id,
          fullName: input.fullName,
          phone: '',
          specialty: '',
          payModel: 'fixed',
          payRate: 0,
          isActive: true,
        }
        dbx.trainers.push(trainer)
        rec.trainerId = trainer.id
      }
      dbx.users.push(rec)
      const { password: _p, ...rest } = rec
      void _p
      return clone(rest as User)
    })
  },
  async toggleUser(id: string, isActive: boolean, actor: User): Promise<void> {
    await sleep(150)
    assertPermission(actor, 'users.manage')
    if (id === actor.id && !isActive) throw new ApiError('self_block', 'O`zingizni bloklay olmaysiz')
    mutate((dbx) => {
      const u = dbx.users.find((x) => x.id === id)
      if (u) u.isActive = isActive
    })
  },
  async setPassword(id: string, password: string, actor: User): Promise<void> {
    await sleep(150)
    assertPermission(actor, 'users.manage')
    if (password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    mutate((dbx) => {
      const u = dbx.users.find((x) => x.id === id)
      if (u) u.password = hashSecret(password)
    })
  },
  async audit(actor?: User): Promise<AuditLog[]> {
    await sleep(160)
    if (actor) assertPermission(actor, 'audit.view')
    return clone(getDB().auditLogs.slice(0, 300))
  },
}

/* --------------------------------- import --------------------------------- */

export interface ImportRow {
  row: number
  fullName: string
  phone: string
  tariffName?: string
  startDate?: string
  endDate?: string
  debt: number
}

export const importApi = {
  validate(rows: ImportRow[], totalRows?: number): ImportPreview {
    const db = getDB()
    const seen = new Set<string>()
    const errors: ImportPreview['errors'] = []
    const result: ImportPreview['rows'] = rows.map((r) => {
      const messages: string[] = []
      const normalized = normalizePhone(r.phone ?? '')
      if (!r.fullName || r.fullName.trim().length < 3) {
        messages.push('F.I.O to‘liq emas')
        errors.push({ row: r.row, column: 'A', message: 'F.I.O to‘liq emas', value: r.fullName ?? '' })
      }
      if (!normalized) {
        messages.push('Telefon formati xato (+998XXXXXXXXX)')
        errors.push({ row: r.row, column: 'B', message: 'Telefon formati xato', value: r.phone ?? '' })
      } else if (db.members.some((m) => m.phone === normalized) || seen.has(normalized)) {
        messages.push('Bu telefon bazada bor (dublikat yaratilmaydi)')
        errors.push({ row: r.row, column: 'B', message: 'Dublikat telefon', value: r.phone })
      }
      if (normalized) seen.add(normalized)
      if (r.tariffName && !db.tariffs.some((t) => t.name.toLowerCase() === r.tariffName!.toLowerCase())) {
        messages.push(`Tarif topilmadi: ${r.tariffName}`)
        errors.push({ row: r.row, column: 'C', message: 'Tarif topilmadi', value: r.tariffName })
      }
      const status = messages.length ? (messages.some((m) => m.includes('dublikat')) ? 'duplicate' : 'error') : 'ok'
      return {
        row: r.row,
        fullName: r.fullName,
        phone: r.phone,
        tariffName: r.tariffName,
        startDate: r.startDate,
        endDate: r.endDate,
        debt: r.debt ?? 0,
        status: status as 'ok' | 'error' | 'duplicate',
        messages,
      }
    })
    const valid = result.filter((r) => r.status === 'ok').length
    return {
      total: totalRows ?? result.length,
      valid,
      errors,
      rows: result,
    }
  },

  async commit(preview: ImportPreview, actor: User): Promise<{ imported: number; errors: number }> {
    await sleep(400)
    assertPermission(actor, 'import.members')
    let imported = 0
    mutate((dbx) => {
      for (const r of preview.rows) {
        if (r.status !== 'ok') continue
        const phone = normalizePhone(r.phone)
        if (!phone) continue
        if (dbx.members.some((m) => m.phone === phone)) continue
        const member: Member = {
          id: uid('m'),
          fullName: r.fullName,
          phone,
          gender: 'male',
          createdAt: nowIso(),
          isActive: true,
        }
        dbx.members.push(member)
        imported += 1
        if (r.tariffName) {
          const tariff = dbx.tariffs.find(
            (t) => t.name.toLowerCase() === r.tariffName!.toLowerCase(),
          )
          if (tariff) {
            const start = r.startDate ?? today()
            const sub: Subscription = {
              id: uid('s'),
              memberId: member.id,
              tariffId: tariff.id,
              tariffName: tariff.name,
              priceSnapshot: tariff.price,
              discountAmount: 0,
              discountPercent: 0,
              totalPrice: tariff.price,
              paidAmount: Math.max(0, tariff.price - (r.debt ?? 0)),
              debtDueDate: r.debt ? addDays(today(), dbx.settings.debtTermDays) : null,
              startDate: start,
              endDate: r.endDate ?? addDays(start, tariff.durationDays ?? 30),
              remainingVisits: tariff.visitsLimit,
              status: 'active',
              isImported: true,
              awaitingDiscountApproval: false,
              createdAt: nowIso(),
            }
            dbx.subscriptions.push(sub)
          }
        }
      }
      dbx.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'member.import',
        entityType: 'member',
        entityId: 'batch',
        newValue: `${imported} a'zo`,
        ip: 'local-client',
        createdAt: nowIso(),
      })
    })
    return { imported, errors: preview.total - preview.valid }
  },
}

export { persist, resetDB }
export const __tz = TZ

