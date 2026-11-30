import { Router } from 'express'
import { z } from 'zod'
import { addDays, getDb, mutateDb, todayDate, uid } from '../db.js'
import { requireAuth, requireRoles, type AuthRequest } from '../middleware/auth.js'
import { evaluateMemberEntry } from '../services/faceService.js'

const router = Router()

/* ------------------------------- Members ------------------------------- */

router.get('/members', requireAuth, requireRoles('director', 'reception', 'trainer'), (_req, res) => {
  const db = getDb()
  const list = db.members.map((m) => {
    const faceEnrolled = db.faceProfiles.some((p) => p.memberId === m.id)
    const evaluation = evaluateMemberEntry(db, m.id)
    return {
      ...m,
      faceEnrolled,
      status: evaluation.subscription?.status ?? 'no_sub',
      debt: evaluation.debt,
    }
  })
  res.json(list)
})

const createMemberSchema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(7),
  email: z.string().email().optional(),
  gender: z.enum(['male', 'female']).default('male'),
  birthDate: z.string().optional(),
  cardUid: z.string().optional(),
  facePersonId: z.string().optional(),
  notes: z.string().optional(),
})

router.post('/members', requireAuth, requireRoles('director', 'reception'), (req, res) => {
  const parsed = createMemberSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Ma‘lumotlar noto‘g‘ri', issues: parsed.error.issues })
    return
  }

  const member = mutateDb((db) => {
    const item = {
      id: uid('m'),
      ...parsed.data,
      facePersonId: parsed.data.facePersonId || `FP-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      isActive: true,
    }
    db.members.unshift(item)
    return item
  })

  res.status(201).json(member)
})

router.get('/members/:id', requireAuth, (req: AuthRequest, res) => {
  const db = getDb()
  const member = db.members.find((m) => m.id === req.params.id)
  if (!member) {
    res.status(404).json({ code: 'not_found', message: 'A‘zo topilmadi' })
    return
  }
  if (req.user?.role === 'member' && req.user.memberId !== member.id) {
    res.status(403).json({ code: 'forbidden', message: 'Ruxsat yo‘q' })
    return
  }
  const faceEnrolled = db.faceProfiles.some((p) => p.memberId === member.id)
  const subscriptions = db.subscriptions.filter((s) => s.memberId === member.id)
  res.json({ ...member, faceEnrolled, subscriptions })
})

/* ------------------------------- Tariffs ------------------------------- */

router.get('/tariffs', requireAuth, (_req, res) => {
  const db = getDb()
  res.json(db.tariffs)
})

/* ---------------------------- Subscriptions ---------------------------- */

const sellSubSchema = z.object({
  memberId: z.string().min(1),
  tariffId: z.string().min(1),
  paidAmount: z.number().min(0),
  discountAmount: z.number().min(0).default(0),
  method: z.enum(['cash', 'terminal', 'p2p']).default('cash'),
})

router.post('/subscriptions', requireAuth, requireRoles('director', 'reception'), (req: AuthRequest, res) => {
  const parsed = sellSubSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Ma‘lumotlar noto‘g‘ri' })
    return
  }

  const out = mutateDb((db) => {
    const member = db.members.find((m) => m.id === parsed.data.memberId)
    const tariff = db.tariffs.find((t) => t.id === parsed.data.tariffId)
    if (!member || !tariff) return null

    const totalPrice = Math.max(0, tariff.price - parsed.data.discountAmount)
    const today = todayDate()
    const sub = {
      id: uid('s'),
      memberId: member.id,
      tariffId: tariff.id,
      tariffName: tariff.name,
      priceSnapshot: tariff.price,
      discountAmount: parsed.data.discountAmount,
      discountPercent: tariff.price > 0 ? Math.round((parsed.data.discountAmount / tariff.price) * 100) : 0,
      totalPrice,
      paidAmount: parsed.data.paidAmount,
      debtDueDate: parsed.data.paidAmount < totalPrice ? addDays(today, 7) : null,
      startDate: today,
      endDate: tariff.durationDays ? addDays(today, tariff.durationDays - 1) : null,
      remainingVisits: tariff.visitsLimit,
      status: 'active' as const,
      createdAt: new Date().toISOString(),
    }
    db.subscriptions.unshift(sub)

    if (parsed.data.paidAmount > 0) {
      const activeShift = db.shifts.find((s) => !s.closedAt) ?? null
      db.counters.payment += 1
      db.payments.unshift({
        id: uid('p'),
        number: String(db.counters.payment).padStart(5, '0'),
        shiftId: activeShift?.id ?? null,
        memberId: member.id,
        subscriptionId: sub.id,
        amount: parsed.data.paidAmount,
        method: parsed.data.method,
        status: 'paid',
        kind: 'subscription',
        createdBy: req.user!.id,
        createdAt: new Date().toISOString(),
      })
    }
    return sub
  })

  if (!out) {
    res.status(404).json({ code: 'not_found', message: 'A‘zo yoki tarif topilmadi' })
    return
  }
  res.status(201).json(out)
})

/* ------------------------------- Check-ins ----------------------------- */

router.get('/checkins/today', requireAuth, (_req, res) => {
  const db = getDb()
  const today = todayDate()
  const list = db.checkins.filter((c) => !c.isCancelled && c.checkedInAt.slice(0, 10) === today)
  res.json(list)
})

router.post('/checkins/:id/checkout', requireAuth, requireRoles('director', 'reception'), (req, res) => {
  const updated = mutateDb((db) => {
    const ci = db.checkins.find((c) => c.id === req.params.id)
    if (!ci) return null
    ci.checkedOutAt = new Date().toISOString()
    return ci
  })
  if (!updated) {
    res.status(404).json({ code: 'not_found', message: 'Tashrif topilmadi' })
    return
  }
  res.json(updated)
})

/* ------------------------------- Cashbox ------------------------------- */

router.get('/cashbox/shift', requireAuth, (_req, res) => {
  const db = getDb()
  const current = db.shifts.find((s) => !s.closedAt) ?? null
  res.json(current)
})

router.post('/cashbox/open', requireAuth, requireRoles('director', 'reception'), (req: AuthRequest, res) => {
  const openingCash = Number(req.body?.openingCash ?? 0)
  const shift = mutateDb((db) => {
    const existing = db.shifts.find((s) => !s.closedAt)
    if (existing) return existing
    const created = {
      id: uid('sh'),
      openedBy: req.user!.id,
      openedAt: new Date().toISOString(),
      openingCash,
      expectedCash: null,
      actualCash: null,
      difference: null,
      closedAt: null,
    }
    db.shifts.unshift(created)
    return created
  })
  res.status(201).json(shift)
})

/* ------------------------------- Settings ------------------------------ */

router.get('/settings', requireAuth, (_req, res) => {
  const db = getDb()
  res.json(db.settings)
})

export default router
