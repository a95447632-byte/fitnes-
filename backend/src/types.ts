export type Role = 'director' | 'reception' | 'trainer' | 'member'
export type Lang = 'uz' | 'ru'
export type Gender = 'male' | 'female'

export interface User {
  id: string
  fullName: string
  login: string
  passwordHash: string
  role: Role
  language: Lang
  isActive: boolean
  phone?: string
  email?: string
  memberId?: string
  trainerId?: string
  lastLogin?: string
}

export type PublicUser = Omit<User, 'passwordHash'>

export interface Member {
  id: string
  fullName: string
  phone: string
  email?: string
  trainerId?: string
  birthDate?: string
  gender: Gender
  photoUrl?: string
  cardUid?: string
  /** Hardware Face ID terminalidagi person ID (Hikvision / Dahua / ZKTeco) */
  facePersonId?: string
  notes?: string
  createdAt: string
  isActive: boolean
}

export interface FaceProfile {
  id: string
  memberId: string
  /** 128-d (face-api.js) yoki 512-d (InsightFace/ArcFace) embedding vektori */
  descriptor: number[]
  /** Yuz rasmi (base64 data URL yoki rasm manzili) */
  photoUrl?: string
  /** Sifat balli 0..1 */
  quality?: number
  /** Qaysi kamera / terminal orqali olingan */
  deviceId?: string
  createdAt: string
  updatedAt: string
}

export type TariffType = 'days' | 'visits' | 'combined'

export interface TariffPlan {
  id: string
  name: string
  type: TariffType
  durationDays: number | null
  visitsLimit: number | null
  price: number
  allowedFrom?: string
  allowedTo?: string
  isActive: boolean
  comment?: string
}

export type SubscriptionStatus =
  | 'pending'
  | 'active'
  | 'frozen'
  | 'expired'
  | 'exhausted'
  | 'cancelled'

export interface Subscription {
  id: string
  memberId: string
  tariffId: string
  tariffName: string
  priceSnapshot: number
  discountAmount: number
  discountPercent: number
  totalPrice: number
  paidAmount: number
  debtDueDate: string | null
  startDate: string | null
  endDate: string | null
  remainingVisits: number | null
  status: SubscriptionStatus
  createdAt: string
}

export type CheckInResult = 'green' | 'yellow' | 'red'

export interface CheckIn {
  id: string
  memberId: string
  memberName: string
  subscriptionId: string | null
  checkedInAt: string
  checkedOutAt: string | null
  /** 'manual' | 'qr' | 'card' | 'face_id' | 'terminal' */
  method: 'manual' | 'qr' | 'card' | 'face_id' | 'terminal'
  confidence?: number
  deviceId?: string
  overrideBy?: string
  overrideReason?: string
  isCancelled: boolean
  result: CheckInResult
  visitsLeftAfter: number | null
  visitDeducted?: boolean
}

export type PaymentMethod = 'cash' | 'terminal' | 'p2p'

export interface Payment {
  id: string
  number: string
  shiftId: string | null
  memberId: string
  subscriptionId?: string
  amount: number
  method: PaymentMethod
  status: 'paid' | 'voided' | 'refunded'
  kind: 'subscription' | 'debt' | 'other'
  reason?: string
  createdBy: string
  createdAt: string
}

export interface CashShift {
  id: string
  openedBy: string
  openedAt: string
  openingCash: number
  expectedCash: number | null
  actualCash: number | null
  difference: number | null
  closedAt: string | null
  closedBy?: string
  comment?: string
}

export interface Settings {
  expiringDays: number
  expiringVisits: number
  receptionDiscountLimit: number
  repeatVisitHours: number
  autoCheckoutHours: number
  clubName: string
}

export interface Database {
  users: User[]
  members: Member[]
  faceProfiles: FaceProfile[]
  tariffs: TariffPlan[]
  subscriptions: Subscription[]
  checkins: CheckIn[]
  payments: Payment[]
  shifts: CashShift[]
  settings: Settings
  counters: {
    payment: number
  }
}
