import { httpRequest } from '@/api/http'
import type { CheckIn, Member, Subscription } from '@/shared/types'

export interface FaceProfileSummary {
  id: string
  memberId: string
  descriptorLength: number
  photoUrl?: string
  quality?: number
  deviceId?: string
  createdAt: string
  updatedAt: string
}

export interface FaceCheckInEvaluation {
  result: 'green' | 'yellow' | 'red'
  allow: boolean
  reasonCode: string | null
  subscription: Subscription | null
  daysLeft: number | null
  visitsLeft: number | null
  debt: number
  isRepeat: boolean
}

export interface FaceIdentifyResponse {
  matched: boolean
  confidence?: number
  distance?: number
  similarity?: number
  member?: Member
  evaluation?: FaceCheckInEvaluation
}

export interface FaceCheckinResponse extends FaceIdentifyResponse {
  allow: boolean
  checkIn?: CheckIn | null
}

export const faceApi = {
  /** A'zoning yuz vektorini (128-d yoki 512-d) backendga saqlash */
  enroll(input: {
    memberId: string
    descriptor: number[]
    photoUrl?: string
    quality?: number
    deviceId?: string
  }): Promise<{ profile: FaceProfileSummary }> {
    return httpRequest('POST', '/api/face/enroll', input)
  },

  /** Yuz vektori bo'yicha a'zoni tanib olish (check-in yaratmaydi) */
  identify(input: {
    descriptor: number[]
    maxDistance?: number
    minSimilarity?: number
  }): Promise<FaceIdentifyResponse> {
    return httpRequest('POST', '/api/face/identify', input)
  },

  /** Face ID orqali zalga kirishni tasdiqlash (tashrif yozadi va limitni ayiradi) */
  checkin(input: {
    descriptor: number[]
    deviceId?: string
    maxDistance?: number
    minSimilarity?: number
  }): Promise<FaceCheckinResponse> {
    return httpRequest('POST', '/api/face/checkin', input)
  },

  /** 1:1 tekshiruv — aniq a'zoning yuzini tasdiqlash */
  verify(input: {
    memberId: string
    descriptor: number[]
  }): Promise<{ verified: boolean; distance: number; similarity: number }> {
    return httpRequest('POST', '/api/face/verify', input)
  },

  /** A'zoning Face ID holatini olish */
  getProfile(memberId: string): Promise<{ enrolled: boolean; profile: FaceProfileSummary | null }> {
    return httpRequest('GET', `/api/face/profiles/${encodeURIComponent(memberId)}`)
  },

  /** A'zoning Face ID profilini o'chirish */
  deleteProfile(memberId: string): Promise<{ ok: boolean }> {
    return httpRequest('DELETE', `/api/face/profiles/${encodeURIComponent(memberId)}`)
  },
}
