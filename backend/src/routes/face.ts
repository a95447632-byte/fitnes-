import { Router } from 'express'
import { z } from 'zod'
import { getDb, mutateDb } from '../db.js'
import { requireAuth, requireRoles, requireTerminalOrAuth } from '../middleware/auth.js'
import {
  cosineSimilarity,
  enrollFaceProfile,
  euclideanDistance,
  evaluateMemberEntry,
  findBestFaceMatch,
  performFaceCheckIn,
} from '../services/faceService.js'

const router = Router()

const descriptorSchema = z.array(z.number().finite()).min(32).max(2048)

const enrollSchema = z.object({
  memberId: z.string().min(1),
  descriptor: descriptorSchema,
  photoUrl: z.string().optional(),
  quality: z.number().min(0).max(1).optional(),
  deviceId: z.string().optional(),
})

/**
 * POST /api/face/enroll
 * A'zoning yuz vektorini (128-d yoki 512-d) bazaga saqlash / yangilash.
 */
router.post('/enroll', requireAuth, requireRoles('director', 'reception'), (req, res) => {
  const parsed = enrollSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Yaroqsiz face descriptor', issues: parsed.error.issues })
    return
  }

  try {
    const profile = enrollFaceProfile(parsed.data)
    res.status(201).json({
      profile: {
        id: profile.id,
        memberId: profile.memberId,
        descriptorLength: profile.descriptor.length,
        quality: profile.quality,
        deviceId: profile.deviceId,
        updatedAt: profile.updatedAt,
      },
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'MEMBER_NOT_FOUND') {
      res.status(404).json({ code: 'member_not_found', message: 'A‘zo topilmadi' })
      return
    }
    throw err
  }
})

const identifySchema = z.object({
  descriptor: descriptorSchema,
  maxDistance: z.number().positive().optional(),
  minSimilarity: z.number().min(0).max(1).optional(),
})

/**
 * POST /api/face/identify
 * 1:N qidiruv — yuz vektori bo'yicha a'zoni topish va abonement holatini tekshirish (check-in yaratmaydi).
 */
router.post('/identify', requireTerminalOrAuth, (req, res) => {
  const parsed = identifySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Yaroqsiz face descriptor', issues: parsed.error.issues })
    return
  }

  const match = findBestFaceMatch(parsed.data.descriptor, {
    maxDistance: parsed.data.maxDistance,
    minSimilarity: parsed.data.minSimilarity,
  })

  if (!match) {
    res.status(404).json({
      matched: false,
      code: 'face_not_recognized',
      message: 'Yuz bazada topilmadi',
    })
    return
  }

  const db = getDb()
  const evaluation = evaluateMemberEntry(db, match.member.id)

  res.json({
    matched: true,
    confidence: match.confidence,
    distance: match.distance,
    similarity: match.similarity,
    member: match.member,
    evaluation,
  })
})

const faceCheckinSchema = z.object({
  descriptor: descriptorSchema,
  deviceId: z.string().optional(),
  maxDistance: z.number().positive().optional(),
  minSimilarity: z.number().min(0).max(1).optional(),
})

/**
 * POST /api/face/checkin
 * Face ID orqali to'g'ridan-to'g'ri zalga kirish:
 * yuzni taniydi -> abonementni tekshiradi -> ruxsat bo'lsa CheckIn yozadi va tashrifni ayiradi.
 */
router.post('/checkin', requireTerminalOrAuth, (req, res) => {
  const parsed = faceCheckinSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Yaroqsiz face descriptor', issues: parsed.error.issues })
    return
  }

  const match = findBestFaceMatch(parsed.data.descriptor, {
    maxDistance: parsed.data.maxDistance,
    minSimilarity: parsed.data.minSimilarity,
  })

  if (!match) {
    res.status(404).json({
      matched: false,
      allow: false,
      code: 'face_not_recognized',
      message: 'Yuz tanilmadi',
    })
    return
  }

  const outcome = performFaceCheckIn({
    memberId: match.member.id,
    method: 'face_id',
    confidence: match.confidence,
    deviceId: parsed.data.deviceId,
  })

  res.status(outcome.evaluation.allow ? 201 : 403).json({
    matched: true,
    allow: outcome.evaluation.allow,
    confidence: match.confidence,
    distance: match.distance,
    similarity: match.similarity,
    member: outcome.member,
    evaluation: outcome.evaluation,
    checkIn: outcome.checkIn,
  })
})

const verifySchema = z.object({
  memberId: z.string().min(1),
  descriptor: descriptorSchema,
})

/**
 * POST /api/face/verify
 * 1:1 tekshiruv — aniq bitta a'zoning yuzini tasdiqlash.
 */
router.post('/verify', requireTerminalOrAuth, (req, res) => {
  const parsed = verifySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Ma‘lumotlar noto‘g‘ri' })
    return
  }

  const db = getDb()
  const profile = db.faceProfiles.find((p) => p.memberId === parsed.data.memberId)
  if (!profile) {
    res.status(404).json({ code: 'face_profile_not_found', message: 'A‘zoda Face ID ro‘yxatdan o‘tmagan' })
    return
  }

  const distance = euclideanDistance(parsed.data.descriptor, profile.descriptor)
  const similarity = cosineSimilarity(parsed.data.descriptor, profile.descriptor)
  const verified =
    parsed.data.descriptor.length <= 160 ? distance <= 0.48 : similarity >= 0.82

  res.json({
    verified,
    distance: Number(distance.toFixed(4)),
    similarity: Number(similarity.toFixed(4)),
  })
})

const terminalWebhookSchema = z.object({
  deviceId: z.string().min(1),
  personId: z.string().min(1),
  confidence: z.number().min(0).max(1).optional(),
  autoCheckin: z.boolean().default(true),
})

/**
 * POST /api/face/webhook/terminal
 * Hikvision / Dahua / ZKTeco turniket terminallari uchun webhook.
 * Header: `x-terminal-key: <TERMINAL_API_KEY>`
 */
router.post('/webhook/terminal', requireTerminalOrAuth, (req, res) => {
  const parsed = terminalWebhookSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ code: 'validation_error', message: 'Terminal payload noto‘g‘ri' })
    return
  }

  const db = getDb()
  const member = db.members.find(
    (m) =>
      m.isActive &&
      (m.facePersonId === parsed.data.personId ||
        m.id === parsed.data.personId ||
        m.cardUid === parsed.data.personId),
  )

  if (!member) {
    res.status(404).json({
      allow: false,
      code: 'member_not_found',
      message: 'Terminal personId bo‘yicha a‘zo topilmadi',
    })
    return
  }

  if (!parsed.data.autoCheckin) {
    const evaluation = evaluateMemberEntry(db, member.id)
    res.json({ allow: evaluation.allow, member, evaluation })
    return
  }

  const outcome = performFaceCheckIn({
    memberId: member.id,
    method: 'terminal',
    confidence: parsed.data.confidence,
    deviceId: parsed.data.deviceId,
  })

  res.status(outcome.evaluation.allow ? 200 : 403).json({
    allow: outcome.evaluation.allow,
    member: outcome.member,
    evaluation: outcome.evaluation,
    checkIn: outcome.checkIn,
  })
})

/**
 * GET /api/face/profiles/:memberId
 * A'zoning Face ID holatini ko'rish (descriptor uzunligi, sifat, oxirgi yangilanish).
 */
router.get('/profiles/:memberId', requireAuth, (req, res) => {
  const db = getDb()
  const profile = db.faceProfiles.find((p) => p.memberId === req.params.memberId)
  if (!profile) {
    res.json({ enrolled: false, profile: null })
    return
  }
  res.json({
    enrolled: true,
    profile: {
      id: profile.id,
      memberId: profile.memberId,
      descriptorLength: profile.descriptor.length,
      photoUrl: profile.photoUrl,
      quality: profile.quality,
      deviceId: profile.deviceId,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    },
  })
})

/**
 * DELETE /api/face/profiles/:memberId
 * A'zoning Face ID profilini o'chirish.
 */
router.delete('/profiles/:memberId', requireAuth, requireRoles('director', 'reception'), (req, res) => {
  const removed = mutateDb((db) => {
    const idx = db.faceProfiles.findIndex((p) => p.memberId === req.params.memberId)
    if (idx === -1) return false
    db.faceProfiles.splice(idx, 1)
    return true
  })

  if (!removed) {
    res.status(404).json({ code: 'not_found', message: 'Face ID profili topilmadi' })
    return
  }
  res.json({ ok: true })
})

export default router
