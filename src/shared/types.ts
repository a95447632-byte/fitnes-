export type Role = 'director' | 'reception' | 'trainer' | 'member'

export type Lang = 'uz' | 'ru'

export type Permission =
  | 'members.view'
  | 'members.create'
  | 'members.edit'
  | 'subscriptions.sell'
  | 'subscriptions.freeze'
  | 'checkin.use'
  | 'cashbox.use'
  | 'discount.upTo10'
  | 'discount.any'
  | 'payments.create'
  | 'payments.void'
  | 'payments.refund'
  | 'expenses.view'
  | 'expenses.create'
  | 'schedule.view'
  | 'schedule.manage'
  | 'attendance.mark'
  | 'trainers.view'
  | 'trainers.manage'
  | 'salaries.pay'
  | 'tariffs.view'
  | 'tariffs.manage'
  | 'reports.view'
  | 'reports.netProfit'
  | 'reports.export'
  | 'approvals.view'
  | 'approvals.decide'
  | 'users.manage'
  | 'settings.manage'
  | 'import.members'
  | 'audit.view'
  /** Mijoz (a'zo) shaxsiy kabineti — faqat o'z ma'lumotlari */
  | 'portal.self'

export interface User {
  id: string
  fullName: string
  login: string
  role: Role
  language: Lang
  isActive: boolean
  phone?: string
  email?: string
  photoUrl?: string
  trainerId?: string
  /** role === 'member' bo'lganda qaysi a'zoga tegishli */
  memberId?: string
}

export type Gender = 'male' | 'female'

export interface Member {
  id: string
  fullName: string
  phone: string
  email?: string
  /** Biriktirilgan trener (ixtiyoriy) */
  trainerId?: string
  birthDate?: string
  gender: Gender
  photoUrl?: string
  cardUid?: string
  notes?: string
  guardianId?: string
  createdAt: string
  isActive: boolean
}

export type TariffType = 'days' | 'visits' | 'combined'

export interface TariffPlan {
  id: string
  name: string
  type: TariffType
  durationDays: number | null
  visitsLimit: number | null
  price: number
  allowedFrom?: string // "07:00"
  allowedTo?: string // "23:00"
  isActive: boolean
  comment?: string
}

export type SubscriptionStatus =
  | 'pending' // kutayotgan (boshlanmagan yoki chegirma tasdiqlanmagan)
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
  discountReason?: string
  totalPrice: number
  paidAmount: number
  debtDueDate: string | null
  startDate: string | null // null = birinchi tashrifdan
  endDate: string | null
  remainingVisits: number | null
  status: SubscriptionStatus
  isImported: boolean
  awaitingDiscountApproval: boolean
  approvalId?: string
  createdAt: string
  note?: string
}

export interface Freeze {
  id: string
  subscriptionId: string
  memberId: string
  startDate: string
  endDate: string
  days: number
  reason: string
  createdBy: string
  createdAt: string
  /** Abonement muddatiga haqiqatan qo'shilgan kunlar (erta bekor qilishda shu asosda qaytariladi) */
  appliedDays?: number
}

export type PaymentMethod = 'cash' | 'terminal' | 'p2p'
export type PaymentStatus = 'paid' | 'voided' | 'refunded' | 'pending_approval'

export interface PaymentSplit {
  method: PaymentMethod
  amount: number
}

export type PaymentKind = 'subscription' | 'debt' | 'other'

export interface PaymentAllocation {
  subscriptionId: string
  amount: number
}

export interface Payment {
  id: string
  number: string
  shiftId: string | null
  memberId: string
  subscriptionId?: string
  amount: number
  splits: PaymentSplit[]
  method: PaymentMethod // asosiy usul (hisobot uchun)
  status: PaymentStatus
  kind: PaymentKind
  reason?: string
  approvedBy?: string
  createdBy: string
  createdAt: string
  voidRequestedBy?: string
  voidRequestedAt?: string
  /** Qarz to'lovi qaysi abonementlarga qanday taqsimlangani (bekor qilishda teskari qaytarish uchun) */
  allocations?: PaymentAllocation[]
  /** Bekor qilingan/qaytarilgan vaqt va u qaysi smenada bo'lgani (kassa qoldig'i uchun) */
  reversedAt?: string
  reversedShiftId?: string | null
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

export type CheckInResult = 'green' | 'yellow' | 'red'

export interface CheckIn {
  id: string
  memberId: string
  memberName: string
  subscriptionId: string | null
  checkedInAt: string
  checkedOutAt: string | null
  overrideBy?: string
  overrideReason?: string
  isCancelled: boolean
  result: CheckInResult
  visitsLeftAfter: number | null
  /** Shu tashrif uchun abonementdan limit ayirilganmi (bekor qilishda faqat shuni qaytaramiz) */
  visitDeducted?: boolean
}

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'salary'
  | 'equipment'
  | 'cleaning'
  | 'marketing'
  | 'other'

export interface Expense {
  id: string
  category: ExpenseCategory
  amount: number
  expenseDate: string
  comment: string
  receiptUrl?: string
  source: 'manual' | 'salary'
  createdBy: string
  createdAt: string
}

export type ApprovalType = 'discount' | 'void' | 'refund'

export interface Approval {
  id: string
  type: ApprovalType
  status: 'pending' | 'approved' | 'rejected'
  memberId?: string
  memberName?: string
  subscriptionId?: string
  paymentId?: string
  amount?: number
  discountPercent?: number
  reason: string
  requestedBy: string
  requestedByName: string
  requestedAt: string
  decidedBy?: string
  decidedByName?: string
  decidedAt?: string
  decisionNote?: string
}

export interface Trainer {
  id: string
  userId?: string
  fullName: string
  phone: string
  specialty: string
  payModel: 'fixed' | 'per_session' | 'percent'
  payRate: number
  isActive: boolean
  photoUrl?: string
}

export interface Schedule {
  id: string
  trainerId: string
  title: string
  dayOfWeek: number // 1..7 (Du..Ya)
  startTime: string // "18:00"
  durationMin: number
  capacity: number
  isActive: boolean
}

export type SessionStatus = 'scheduled' | 'completed' | 'cancelled'

export interface ClassSession {
  id: string
  scheduleId: string
  trainerId: string
  title: string
  sessionDate: string
  startTime: string
  durationMin: number
  status: SessionStatus
}

export interface Attendance {
  id: string
  sessionId: string
  memberId: string
  memberName: string
  status: 'present' | 'absent' | 'late'
}

export interface SalaryPayment {
  id: string
  trainerId: string
  trainerName: string
  periodFrom: string
  periodTo: string
  amount: number
  sessionsCount: number
  status: 'pending' | 'paid'
  paidAt?: string
  expenseId?: string
}

export interface Settings {
  expiringDays: number
  expiringVisits: number
  receptionDiscountLimit: number
  freezeMinDays: number
  freezeMaxDays: number
  freezeTotalDays: number
  debtTermDays: number
  debtAllowPercent: number
  repeatVisitHours: number
  autoCheckoutHours: number
  firstVisitWaitDays: number
  clubName: string
  receiptDisclaimer: string
}

export interface AuditLog {
  id: string
  userId: string
  userName: string
  action: string
  entityType: string
  entityId: string
  oldValue?: string
  newValue?: string
  ip: string
  createdAt: string
}

export interface ImportError {
  row: number
  column: string
  message: string
  value: string
}

export interface ImportPreview {
  total: number
  valid: number
  errors: ImportError[]
  rows: Array<{
    row: number
    fullName: string
    phone: string
    tariffName?: string
    startDate?: string
    endDate?: string
    debt: number
    status: 'ok' | 'error' | 'duplicate'
    messages: string[]
  }>
}

/* ------------------------------------------------------------------ */
/* Sport mahsulotlari va sotuv (POS)                                   */
/* ------------------------------------------------------------------ */

export type ProductCategory = 'supplement' | 'drink' | 'food' | 'gear' | 'apparel' | 'accessory' | 'other'

export interface Product {
  id: string
  name: string
  category: ProductCategory
  /** Sotuv narxi (so'm) */
  price: number
  /** Tan narxi — foyda hisoblash uchun */
  cost: number
  /** Ombordagi qoldiq (dona) */
  stock: number
  /** Ogohlantirish chegarasi */
  lowStockAt: number
  sku?: string
  isActive: boolean
  createdAt: string
}

export interface SaleItem {
  productId: string
  productName: string
  unitPrice: number
  quantity: number
  /** unitPrice * quantity − discount */
  lineTotal: number
}

export type SaleChannel = 'pos' | 'member_order'

export interface ProductSale {
  id: string
  number: string
  shiftId: string | null
  /** Mijoz bo'lmasa — "walk-in" (kim o'tib ketsa) */
  memberId?: string
  memberName?: string
  items: SaleItem[]
  subtotal: number
  discountAmount: number
  total: number
  splits: PaymentSplit[]
  method: PaymentMethod
  status: 'paid' | 'voided' | 'refunded'
  costTotal: number
  profit: number
  channel: SaleChannel
  reason?: string
  createdBy: string
  createdAt: string
}
