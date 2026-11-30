import { addDays, getDb, mutateDb, todayDate, uid } from '../db.js'
import type { CheckIn, CheckInResult, Database, FaceProfile, Member, Subscription } from '../types.js'

const DEFAULT_MAX_DISTANCE = Number(process.env.FACE_MAX_DISTANCE ?? 0.48)
const DEFAULT_MIN_SIMILARITY = Number(process.env.FACE_MIN_SIMILARITY ?? 0.82)

export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Infinity
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return -1
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom === 0 ? -1 : dot / denom
}

export interface FaceMatch {
  profile: FaceProfile
  member: Member
  distance: number
  similarity: number
  confidence: number
}

export function findBestFaceMatch(
  descriptor: number[],
  options?: { maxDistance?: number; minSimilarity?: number },
): FaceMatch | null {
  const db = getDb()
  const maxDistance = options?.maxDistance ?? DEFAULT_MAX_DISTANCE
  const minSimilarity = options?.minSimilarity ?? DEFAULT_MIN_SIMILARITY

  let best: FaceMatch | null = null

  for (const profile of db.faceProfiles) {
    if (profile.descriptor.length !== descriptor.length) continue
    const member = db.members.find((m) => m.id === profile.memberId && m.isActive)
    if (!member) continue

    const distance = euclideanDistance(descriptor, profile.descriptor)
    const similarity = cosineSimilarity(descriptor, profile.descriptor)

    // 128-d descriptorlarda odatda Euclidean distance <= 0.48 yaxshi natija beradi,
    // 512-d ArcFace/InsightFace descriptorlarda esa cosine similarity >= 0.82 ishlatiladi.
    const matched =
      descriptor.length <= 160
        ? distance <= maxDistance
        : similarity >= minSimilarity

    if (!matched) continue

    if (!best || similarity > best.similarity) {
      const confidence = Math.max(0, Math.min(1, Number(similarity.toFixed(4))))
      best = { profile, member, distance: Number(distance.toFixed(4)), similarity: Number(similarity.toFixed(4)), confidence }
    }
  }

  return best
}

export function enrollFaceProfile(input: {
  memberId: string
  descriptor: number[]
  photoUrl?: string
  quality?: number
  deviceId?: string
}): FaceProfile {
  return mutateDb((db) => {
    const member = db.members.find((m) => m.id === input.memberId)
    if (!member) {
      throw new Error('MEMBER_NOT_FOUND')
    }
    const now = new Date().toISOString()
    if (input.photoUrl) {
      member.photoUrl = input.photoUrl
    }

    const existing = db.faceProfiles.find((p) => p.memberId === input.memberId)
    if (existing) {
      existing.descriptor = input.descriptor
      if (input.photoUrl) existing.photoUrl = input.photoUrl
      if (input.quality !== undefined) existing.quality = input.quality
      if (input.deviceId) existing.deviceId = input.deviceId
      existing.updatedAt = now
      return existing
    }

    const profile: FaceProfile = {
      id: uid('fp'),
      memberId: input.memberId,
      descriptor: input.descriptor,
      photoUrl: input.photoUrl,
      quality: input.quality,
      deviceId: input.deviceId,
      createdAt: now,
      updatedAt: now,
    }
    db.faceProfiles.unshift(profile)
    return profile
  })
}

export interface CheckInEvaluation {
  result: CheckInResult
  allow: boolean
  reasonCode: string | null
  subscription: Subscription | null
  daysLeft: number | null
  visitsLeft: number | null
  debt: number
  isRepeat: boolean
}

export function evaluateMemberEntry(db: Database, memberId: string): CheckInEvaluation {
  const today = todayDate()
  const memberSubs = db.subscriptions.filter((s) => s.memberId === memberId)
  const debt = memberSubs.reduce((sum, s) => sum + Math.max(0, s.totalPrice - s.paidAmount), 0)

  const activeSub =
    memberSubs.find((s) => s.status === 'active') ??
    memberSubs.find((s) => s.status === 'frozen') ??
    memberSubs[0] ??
    null

  if (!activeSub) {
    return {
      result: 'red',
      allow: false,
      reasonCode: 'no_subscription',
      subscription: null,
      daysLeft: null,
      visitsLeft: null,
      debt,
      isRepeat: false,
    }
  }

  if (activeSub.status === 'frozen') {
    return {
      result: 'red',
      allow: false,
      reasonCode: 'frozen',
      subscription: activeSub,
      daysLeft: null,
      visitsLeft: activeSub.remainingVisits,
      debt,
      isRepeat: false,
    }
  }

  if (activeSub.status !== 'active') {
    return {
      result: 'red',
      allow: false,
      reasonCode: 'expired',
      subscription: activeSub,
      daysLeft: 0,
      visitsLeft: activeSub.remainingVisits,
      debt,
      isRepeat: false,
    }
  }

  let daysLeft: number | null = null
  if (activeSub.endDate) {
    const diffMs = new Date(`${activeSub.endDate}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()
    daysLeft = Math.floor(diffMs / 86_400_000)
    if (daysLeft < 0) {
      return {
        result: 'red',
        allow: false,
        reasonCode: 'expired',
        subscription: activeSub,
        daysLeft: 0,
        visitsLeft: activeSub.remainingVisits,
        debt,
        isRepeat: false,
      }
    }
  }

  if (activeSub.remainingVisits !== null && activeSub.remainingVisits <= 0) {
    return {
      result: 'red',
      allow: false,
      reasonCode: 'no_visits',
      subscription: activeSub,
      daysLeft,
      visitsLeft: 0,
      debt,
      isRepeat: false,
    }
  }

  const repeatMs = db.settings.repeatVisitHours * 3_600_000
  const recentCheckin = db.checkins.find(
    (c) =>
      c.memberId === memberId &&
      !c.isCancelled &&
      Date.now() - new Date(c.checkedInAt).getTime() < repeatMs,
  )

  const result: CheckInResult = debt > 0 ? 'yellow' : 'green'

  return {
    result,
    allow: true,
    reasonCode: debt > 0 ? 'has_debt' : null,
    subscription: activeSub,
    daysLeft,
    visitsLeft: activeSub.remainingVisits,
    debt,
    isRepeat: Boolean(recentCheckin),
  }
}

export function performFaceCheckIn(params: {
  memberId: string
  method: 'face_id' | 'terminal'
  confidence?: number
  deviceId?: string
}): { checkIn: CheckIn | null; evaluation: CheckInEvaluation; member: Member } {
  return mutateDb((db) => {
    const member = db.members.find((m) => m.id === params.memberId)
    if (!member) throw new Error('MEMBER_NOT_FOUND')

    const evaluation = evaluateMemberEntry(db, member.id)
    if (!evaluation.allow || !evaluation.subscription) {
      return { checkIn: null, evaluation, member }
    }

    const sub = evaluation.subscription
    const today = todayDate()

    // Birinchi tashrifda abonementni faollashtirish
    if (!sub.startDate) {
      const tariff = db.tariffs.find((t) => t.id === sub.tariffId)
      sub.startDate = today
      if (tariff?.durationDays) {
        sub.endDate = addDays(today, tariff.durationDays - 1)
      }
    }

    let visitDeducted = false
    if (sub.remainingVisits !== null && !evaluation.isRepeat) {
      sub.remainingVisits = Math.max(0, sub.remainingVisits - 1)
      visitDeducted = true
      if (sub.remainingVisits === 0) {
        sub.status = 'exhausted'
      }
    }

    const checkIn: CheckIn = {
      id: uid('ci'),
      memberId: member.id,
      memberName: member.fullName,
      subscriptionId: sub.id,
      checkedInAt: new Date().toISOString(),
      checkedOutAt: null,
      method: params.method,
      confidence: params.confidence,
      deviceId: params.deviceId,
      isCancelled: false,
      result: evaluation.result,
      visitsLeftAfter: sub.remainingVisits,
      visitDeducted,
    }

    db.checkins.unshift(checkIn)
    return { checkIn, evaluation, member }
  })
}
