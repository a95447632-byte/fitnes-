/**
 * Sport mahsulotlari (POS) + trener mijozlari API'si.
 */
import type {
  Member,
  PaymentMethod,
  PaymentSplit,
  Product,
  ProductSale,
  SaleItem,
  Subscription,
  Trainer,
  User,
} from '@/shared/types'
import { getDB, mutate } from '@/api/db'
import { d, daysBetween, nowIso, today } from '@/shared/lib/date'
import { sleep, uid } from '@/shared/lib/utils'
import { ApiError } from '@/api/errors'
import { assertPermission, assertRole } from '@/api/guard'
import { debt, deriveStatus, pickPrimarySubscription } from '@/api/domain'

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

/* ------------------------- trainer <-> clients ---------------------------- */

export interface TrainerClient {
  member: Member
  subscription: Subscription | null
  status: 'active' | 'expiring' | 'expired' | 'no_sub' | 'frozen' | 'debtor'
  daysLeft: number | null
  visitsLeft: number | null
  debt: number
  tariffName: string | null
  lastVisit: string | null
  visitsThisMonth: number
  /** Shu trener bilan o'tkazilgan darslar soni */
  sessionsWithTrainer: number
  attendance: number
}

export const trainerClientsApi = {
  /** Trener o'z mijozlarini ko'radi (faqat o'zi biriktirilganlar) */
  async mine(actor: User): Promise<TrainerClient[]> {
    await sleep(200)
    assertRole(actor, ['trainer'])
    if (!actor.trainerId) throw new ApiError('no_trainer_link', 'Trener bog`lanmagan')

    const db = getDB()
    const clients = db.members.filter((m) => m.trainerId === actor.trainerId)
    const month = today().slice(0, 7)

    const mySessions = db.classSessions.filter(
      (s) => s.trainerId === actor.trainerId && s.status === 'completed',
    )
    const mySessionIds = new Set(mySessions.map((s) => s.id))

    const out: TrainerClient[] = clients.map((m) => {
      const own = db.subscriptions.filter((s) => s.memberId === m.id)
      const sub = pickPrimarySubscription(own, db.settings)
      const st = sub ? deriveStatus(sub, db.settings) : null
      const left = sub?.endDate ? daysBetween(today(), sub.endDate) : null
      const visLeft = sub?.remainingVisits ?? null
      const dbt = sub ? debt(sub) : 0

      let status: TrainerClient['status'] = 'no_sub'
      if (sub) {
        if (st === 'frozen') status = 'frozen'
        else if (st === 'active') {
          const expiring =
            (left !== null && left <= db.settings.expiringDays) ||
            (visLeft !== null && visLeft <= db.settings.expiringVisits)
          status = expiring ? 'expiring' : 'active'
        } else status = 'expired'
        if (dbt > 0 && (status === 'active' || status === 'expiring')) status = 'debtor'
      }

      const myVisits = db.checkIns.filter((c) => c.memberId === m.id && !c.isCancelled)
      const lastVisit = myVisits.length
        ? [...myVisits].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt))[0].checkedInAt
        : null
      const visitsThisMonth = myVisits.filter(
        (c) => d(c.checkedInAt).format('YYYY-MM') === month,
      ).length

      const attendance = db.attendances.filter(
        (a) => a.memberId === m.id && mySessionIds.has(a.sessionId) && a.status !== 'absent',
      ).length

      return {
        member: m,
        subscription: sub,
        status,
        daysLeft: left,
        visitsLeft: visLeft,
        debt: dbt,
        tariffName: sub?.tariffName ?? null,
        lastVisit,
        visitsThisMonth,
        sessionsWithTrainer: mySessions.length,
        attendance,
      }
    })

    return clone(out.sort((a, b) => a.member.fullName.localeCompare(b.member.fullName)))
  },

  /** Trener o'z darslarida qatnashgan mijozlar tarixi */
  async clientHistory(actor: User, memberId: string) {
    await sleep(180)
    assertRole(actor, ['trainer'])
    const db = getDB()
    const member = db.members.find((m) => m.id === memberId)
    if (!member) throw new ApiError('not_found', 'Member not found')
    if (member.trainerId !== actor.trainerId) throw new ApiError('forbidden', 'Bu sizning mijozingiz emas')

    const mySessionIds = new Set(
      db.classSessions
        .filter((s) => s.trainerId === actor.trainerId)
        .map((s) => s.id),
    )
    const rows = db.attendances
      .filter((a) => a.memberId === memberId && mySessionIds.has(a.sessionId))
      .map((a) => {
        const session = db.classSessions.find((s) => s.id === a.sessionId)!
        return { session, status: a.status }
      })
      .sort((x, y) => (y.session.sessionDate + y.session.startTime).localeCompare(x.session.sessionDate + x.session.startTime))
    return clone(rows)
  },
}

/** A'zoga trener biriktirish (direktor/resepshn) */
export const memberTrainerApi = {
  async assign(memberId: string, trainerId: string | undefined, actor: User): Promise<Member> {
    await sleep(180)
    assertPermission(actor, 'members.edit')
    return mutate((db) => {
      const m = db.members.find((x) => x.id === memberId)
      if (!m) throw new ApiError('not_found', 'Member not found')
      if (trainerId && !db.trainers.some((t) => t.id === trainerId && t.isActive)) {
        throw new ApiError('trainer_not_found', 'Trener topilmadi')
      }
      const old = m.trainerId
      m.trainerId = trainerId
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'member.trainer',
        entityType: 'member',
        entityId: m.id,
        oldValue: old ?? '',
        newValue: trainerId ?? '',
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(m)
    })
  },

  async availableTrainers(): Promise<Trainer[]> {
    await sleep(120)
    return clone(getDB().trainers.filter((t) => t.isActive))
  },
}

/* --------------------------------- products ------------------------------- */

export const productsApi = {
  async list(includeInactive = false): Promise<Product[]> {
    await sleep(150)
    const db = getDB()
    return clone(
      db.products
        .filter((p) => (includeInactive ? true : p.isActive))
        .sort((a, b) => a.name.localeCompare(b.name)),
    )
  },

  async create(input: Omit<Product, 'id' | 'createdAt' | 'isActive'>, actor: User): Promise<Product> {
    await sleep(200)
    assertPermission(actor, 'settings.manage')
    if (input.price < 0 || input.cost < 0 || input.stock < 0) {
      throw new ApiError('invalid_product', 'Narx/qoldiq manfiy bo`lmaydi')
    }
    return mutate((db) => {
      const p: Product = { ...input, id: uid('pr'), createdAt: nowIso(), isActive: true }
      db.products.push(p)
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'product.create',
        entityType: 'product',
        entityId: p.id,
        newValue: p.name,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(p)
    })
  },

  async update(id: string, patch: Partial<Product>, actor: User): Promise<Product> {
    await sleep(180)
    assertPermission(actor, 'settings.manage')
    if (
      (patch.price !== undefined && patch.price < 0) ||
      (patch.cost !== undefined && patch.cost < 0) ||
      (patch.stock !== undefined && patch.stock < 0)
    ) {
      throw new ApiError('invalid_product', 'Narx/qoldiq manfiy bo`lmaydi')
    }
    return mutate((db) => {
      const p = db.products.find((x) => x.id === id)
      if (!p) throw new ApiError('not_found', 'Product not found')
      const before = { ...p }
      Object.assign(p, patch)
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'product.update',
        entityType: 'product',
        entityId: p.id,
        oldValue: JSON.stringify({ price: before.price, stock: before.stock, name: before.name }),
        newValue: JSON.stringify({ price: p.price, stock: p.stock, name: p.name }),
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(p)
    })
  },

  /** Omborni to'ldirish (kirim) */
  async restock(id: string, quantity: number, actor: User): Promise<Product> {
    await sleep(160)
    assertPermission(actor, 'settings.manage')
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new ApiError('invalid_quantity', 'Kirim miqdori 1 dan katta bo`lsin')
    }
    return mutate((db) => {
      const p = db.products.find((x) => x.id === id)
      if (!p) throw new ApiError('not_found', 'Product not found')
      p.stock += Math.floor(quantity)
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'product.restock',
        entityType: 'product',
        entityId: p.id,
        newValue: `+${Math.floor(quantity)}`,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(p)
    })
  },
}

export interface CartLine {
  productId: string
  quantity: number
}

export interface CheckoutInput {
  lines: CartLine[]
  memberId?: string
  discountAmount?: number
  splits: PaymentSplit[]
  reason?: string
}

export const salesApi = {
  async list(actor?: User): Promise<ProductSale[]> {
    await sleep(160)
    if (actor) assertPermission(actor, 'cashbox.use')
    return clone([...getDB().productSales].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  },

  async byShift(shiftId: string, actor?: User): Promise<ProductSale[]> {
    await sleep(140)
    if (actor) assertPermission(actor, 'cashbox.use')
    return clone(
      getDB()
        .productSales.filter((s) => s.shiftId === shiftId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  /** Sotuv cheki — mijoz faqat o'zinikini ko'radi */
  async get(id: string, actor?: User): Promise<ProductSale | null> {
    await sleep(100)
    const s = getDB().productSales.find((x) => x.id === id)
    if (!s) return null
    if (actor?.role === 'member') {
      if (!actor.memberId || s.memberId !== actor.memberId) {
        throw new ApiError('forbidden', 'Bu chek sizga tegishli emas')
      }
      return clone(s)
    }
    if (actor) assertPermission(actor, 'cashbox.use')
    return clone(s)
  },

  /**
   * Sotuvni yakunlash: ombor kamayadi, smenaga bog'lanadi, audit yoziladi.
   * Ombor yetmasa — xato qaytaradi (qismiy sotuv yo'q).
   */
  async checkout(input: CheckoutInput, actor: User): Promise<ProductSale> {
    await sleep(320)
    assertPermission(actor, 'cashbox.use')
    if (!input.lines.length) throw new ApiError('empty_cart', 'Savat bo`sh')

    return mutate((db) => {
      const shift = db.shifts.find((s) => !s.closedAt)
      if (!shift) throw new ApiError('no_shift', 'Smena ochilmagan — sotuv qilib bo`lmaydi')

      const items: SaleItem[] = []
      let subtotal = 0
      let costTotal = 0
      for (const line of input.lines) {
        const p = db.products.find((x) => x.id === line.productId)
        if (!p) throw new ApiError('not_found', `Mahsulot topilmadi`)
        if (!p.isActive) throw new ApiError('product_inactive', `${p.name} nofaol`)
        if (line.quantity <= 0) continue
        if (p.stock < line.quantity) {
          throw new ApiError('out_of_stock', `${p.name}: omborda ${p.stock} dona qoldi`)
        }
        const lineTotal = p.price * line.quantity
        items.push({
          productId: p.id,
          productName: p.name,
          unitPrice: p.price,
          quantity: line.quantity,
          lineTotal,
        })
        subtotal += lineTotal
        costTotal += p.cost * line.quantity
      }
      if (!items.length) throw new ApiError('empty_cart', 'Savat bo`sh')

      // Chegirma limiti — direktor bo'lmasa settings'dagi limitdan oshmasin
      const discount = Math.max(0, Math.min(input.discountAmount ?? 0, subtotal))
      const discountPercent = subtotal > 0 ? (discount / subtotal) * 100 : 0
      if (
        actor.role !== 'director' &&
        discountPercent > db.settings.receptionDiscountLimit
      ) {
        throw new ApiError('discount_limit', `Chegirma ${db.settings.receptionDiscountLimit}% dan oshmasin`)
      }
      const total = subtotal - discount
      const paid = input.splits.reduce((s, x) => s + x.amount, 0)
      if (Math.abs(paid - total) > 1) {
        throw new ApiError('amount_mismatch', 'To`lov summasi mos emas')
      }

      for (const it of items) {
        const p = db.products.find((x) => x.id === it.productId)!
        p.stock -= it.quantity
      }

      db.counters.sale += 1
      const buyer = input.memberId ? db.members.find((m) => m.id === input.memberId) : undefined
      const sale: ProductSale = {
        id: uid('sale'),
        number: String(db.counters.sale),
        shiftId: shift.id,
        memberId: buyer?.id,
        memberName: buyer?.fullName,
        items,
        subtotal,
        discountAmount: discount,
        total,
        splits: input.splits,
        method: input.splits[0]?.method ?? 'cash',
        status: 'paid',
        costTotal,
        profit: total - costTotal,
        channel: 'pos',
        reason: input.reason,
        createdBy: actor.id,
        createdAt: nowIso(),
      }
      db.productSales.unshift(sale)

      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'sale.create',
        entityType: 'sale',
        entityId: sale.id,
        newValue: `${items.length} xil, ${total}`,
        ip: 'local-client',
        createdAt: nowIso(),
      })

      return clone(sale)
    })
  },

  async voidSale(id: string, reason: string, actor: User): Promise<ProductSale> {
    await sleep(200)
    assertPermission(actor, 'payments.void')
    if (actor.role !== 'director') throw new ApiError('forbidden', 'Faqat direktor')
    if (!reason.trim()) throw new ApiError('reason_required', 'Bekor qilish sababi kerak')
    return mutate((db) => {
      const s = db.productSales.find((x) => x.id === id)
      if (!s) throw new ApiError('not_found', 'Sale not found')
      if (s.status !== 'paid') throw new ApiError('bad_status', 'Faqat to`langan sotuv')
      for (const it of s.items) {
        const p = db.products.find((x) => x.id === it.productId)
        if (p) p.stock += it.quantity
      }
      s.status = 'voided'
      s.reason = reason
      db.auditLogs.unshift({
        id: uid('al'),
        userId: actor.id,
        userName: actor.fullName,
        action: 'sale.void',
        entityType: 'sale',
        entityId: s.id,
        newValue: reason,
        ip: 'local-client',
        createdAt: nowIso(),
      })
      return clone(s)
    })
  },

  /** POS statistikasi: bugungi savdo, foyda, eng ko'p sotilgan */
  async stats(): Promise<{
    todayTotal: number
    todayCount: number
    todayProfit: number
    lowStock: Product[]
    topProducts: Array<{ productId: string; productName: string; qty: number; total: number }>
  }> {
    await sleep(160)
    const db = getDB()
    const key = today()
    const todays = db.productSales.filter(
      (s) => s.status === 'paid' && d(s.createdAt).format('YYYY-MM-DD') === key,
    )
    const paid = db.productSales.filter((s) => s.status === 'paid')

    const agg = new Map<string, { productId: string; productName: string; qty: number; total: number }>()
    for (const s of paid) {
      for (const it of s.items) {
        const cur = agg.get(it.productId) ?? {
          productId: it.productId,
          productName: it.productName,
          qty: 0,
          total: 0,
        }
        cur.qty += it.quantity
        cur.total += it.lineTotal
        agg.set(it.productId, cur)
      }
    }

    return clone({
      todayTotal: todays.reduce((a, s) => a + s.total, 0),
      todayCount: todays.length,
      todayProfit: todays.reduce((a, s) => a + s.profit, 0),
      lowStock: db.products.filter((p) => p.isActive && p.stock <= p.lowStockAt),
      topProducts: [...agg.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    })
  },
}

export type { PaymentMethod }
