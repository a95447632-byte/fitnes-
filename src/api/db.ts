import type {
  Approval,
  Attendance,
  AuditLog,
  CashShift,
  CheckIn,
  ClassSession,
  Expense,
  Freeze,
  Member,
  Payment,
  Product,
  ProductSale,
  SalaryPayment,
  Schedule,
  Settings,
  Subscription,
  TariffPlan,
  Trainer,
  User,
} from '@/shared/types'
import { addDays, dayjs, daysBetween, today, TZ } from '@/shared/lib/date'
import { hashSecret, uid } from '@/shared/lib/utils'

const DB_KEY = 'fitcrm.db.v9'
/** Avvalgi sxema kalitlari — ma'lumot yo'qolmasin, migratsiya bilan ko'chiriladi */
const LEGACY_DB_KEYS = ['fitcrm.db.v8']
const SCHEMA_VERSION = 2
export { DB_KEY, SCHEMA_VERSION }

export interface UserRecord extends User {
  password: string
  pin?: string
  lastLogin?: string
}

export interface DB {
  version: number
  users: UserRecord[]
  members: Member[]
  tariffs: TariffPlan[]
  subscriptions: Subscription[]
  freezes: Freeze[]
  checkIns: CheckIn[]
  shifts: CashShift[]
  payments: Payment[]
  expenses: Expense[]
  trainers: Trainer[]
  schedules: Schedule[]
  classSessions: ClassSession[]
  attendances: Attendance[]
  salaryPayments: SalaryPayment[]
  approvals: Approval[]
  products: Product[]
  productSales: ProductSale[]
  auditLogs: AuditLog[]
  settings: Settings
  counters: { payment: number; checkin: number; member: number; sale: number }
}

export const DEFAULT_SETTINGS: Settings = {
  expiringDays: 3,
  expiringVisits: 2,
  receptionDiscountLimit: 10,
  freezeMinDays: 3,
  freezeMaxDays: 30,
  freezeTotalDays: 60,
  debtTermDays: 14,
  debtAllowPercent: 50,
  repeatVisitHours: 3,
  autoCheckoutHours: 3,
  firstVisitWaitDays: 30,
  clubName: 'Olymp Fitness',
  receiptDisclaimer: 'Ichki hisob cheki — fiskal chek emas',
}

/* ------------------------------------------------------------------ */
/* Deterministik pseudo-random (barqaror demo ma'lumot uchun)          */
/* ------------------------------------------------------------------ */
function makeRandom(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const FIRST_NAMES_M = [
  'Aziz', 'Bekzod', 'Davron', 'Eldor', 'Farrux', 'Gʻayrat', 'Islom', 'Jasur', 'Kamron', 'Laziz',
  'Mirjalol', 'Nodir', 'Otabek', 'Ravshan', 'Sardor', 'Temur', 'Ulugʻbek', 'Vohid', 'Zafar', 'Shohruh',
]
const FIRST_NAMES_F = [
  'Aziza', 'Barno', 'Dilnoza', 'Elnora', 'Feruza', 'Gulnora', 'Iroda', 'Jamila', 'Kamola', 'Lola',
  'Madina', 'Nilufar', 'Ozoda', 'Robiya', 'Sevara', 'Tursunoy', 'Umida', 'Vasila', 'Zulfiya', 'Shahnoza',
]
const LAST_NAMES = [
  'Karimov', 'Toshmatov', 'Rahimov', 'Yusupov', 'Abdullayev', 'Nazarov', 'Qodirov', 'Sultonov',
  'Ismoilov', 'Xolmatov', 'Ergashev', 'Mamatov', 'Sobirov', 'Tursunov', 'Umarov', 'Yoʻldoshev',
]

function pick<T>(arr: T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length)]
}

function phone(seq: number): string {
  const suffix = String(1000000 + seq).slice(-7)
  return `+99890${suffix}`
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */
function seed(): DB {
  const rnd = makeRandom(20261127)
  const now = dayjs().tz(TZ)
  const settings = { ...DEFAULT_SETTINGS }

  const users: UserRecord[] = [
    {
      id: 'u_director',
      fullName: 'Ismoiljon Karimov',
      login: 'director',
      password: hashSecret('director123'),
      pin: hashSecret('1234'),
      role: 'director',
      language: 'uz',
      isActive: true,
      phone: '+998901112233',
    },
    {
      id: 'u_reception',
      fullName: 'Dilnoza Yusupova',
      login: 'reception',
      password: hashSecret('reception123'),
      role: 'reception',
      language: 'uz',
      isActive: true,
      phone: '+998902223344',
    },
    {
      id: 'u_trainer',
      fullName: 'Sardor Rahimov',
      login: 'trainer',
      password: hashSecret('trainer123'),
      role: 'trainer',
      language: 'uz',
      isActive: true,
      phone: '+998903334455',
      trainerId: 'tr_1',
    },
    {
      id: 'u_reception2',
      fullName: 'Kamola Nazarova',
      login: 'reception2',
      password: hashSecret('reception123'),
      role: 'reception',
      language: 'ru',
      isActive: true,
      phone: '+998904445566',
    },
  ]

  const tariffs: TariffPlan[] = [
    {
      id: 'tf_1',
      name: 'Oylik standart',
      type: 'days',
      durationDays: 30,
      visitsLimit: null,
      price: 450000,
      allowedFrom: '07:00',
      allowedTo: '23:00',
      isActive: true,
    },
    {
      id: 'tf_2',
      name: '3 oylik',
      type: 'days',
      durationDays: 90,
      visitsLimit: null,
      price: 1150000,
      allowedFrom: '07:00',
      allowedTo: '23:00',
      isActive: true,
    },
    {
      id: 'tf_3',
      name: '12 tashrif',
      type: 'visits',
      durationDays: 60,
      visitsLimit: 12,
      price: 350000,
      allowedFrom: '07:00',
      allowedTo: '23:00',
      isActive: true,
    },
    {
      id: 'tf_4',
      name: 'Student (kunduzgi)',
      type: 'days',
      durationDays: 30,
      visitsLimit: null,
      price: 320000,
      allowedFrom: '09:00',
      allowedTo: '17:00',
      isActive: true,
    },
    {
      id: 'tf_5',
      name: 'Yillik premium',
      type: 'days',
      durationDays: 365,
      visitsLimit: null,
      price: 3800000,
      allowedFrom: '06:00',
      allowedTo: '23:59',
      isActive: true,
    },
    {
      id: 'tf_6',
      name: 'Eski tarif (arxiv)',
      type: 'days',
      durationDays: 30,
      visitsLimit: null,
      price: 380000,
      allowedFrom: '07:00',
      allowedTo: '23:00',
      isActive: false,
    },
  ]

  const trainers: Trainer[] = [
    {
      id: 'tr_1',
      userId: 'u_trainer',
      fullName: 'Sardor Rahimov',
      phone: '+998903334455',
      specialty: 'CrossFit / Functional',
      payModel: 'per_session',
      payRate: 45000,
      isActive: true,
    },
    {
      id: 'tr_2',
      fullName: 'Nilufar Karimova',
      phone: '+998907778899',
      specialty: 'Yoga / Pilates',
      payModel: 'per_session',
      payRate: 40000,
      isActive: true,
    },
    {
      id: 'tr_3',
      fullName: 'Bekzod Toshmatov',
      phone: '+998908889900',
      specialty: 'Boks',
      payModel: 'fixed',
      payRate: 3000000,
      isActive: true,
    },
    {
      id: 'tr_4',
      fullName: 'Otabek Sultonov',
      phone: '+998909990011',
      specialty: 'Kuch tayyorgarligi',
      payModel: 'percent',
      payRate: 35,
      isActive: true,
    },
  ]

  const members: Member[] = []
  const subscriptions: Subscription[] = []
  const payments: Payment[] = []
  const checkIns: CheckIn[] = []
  const freezes: Freeze[] = []

  const activeTariffs = tariffs.filter((t) => t.isActive)
  const MEMBER_COUNT = 180

  for (let i = 1; i <= MEMBER_COUNT; i++) {
    const isMale = rnd() > 0.45
    const first = pick(isMale ? FIRST_NAMES_M : FIRST_NAMES_F, rnd)
    const last = pick(LAST_NAMES, rnd)
    const gender = isMale ? 'male' : 'female'
    const member: Member = {
      id: `m_${i}`,
      fullName: `${last} ${first}`,
      phone: phone(i),
      birthDate: now
        .subtract(18 + Math.floor(rnd() * 30), 'year')
        .subtract(Math.floor(rnd() * 300), 'day')
        .format('YYYY-MM-DD'),
      gender,
      cardUid: `RF${String(100000 + i)}`,
      createdAt: now.subtract(Math.floor(rnd() * 300), 'day').toISOString(),
      isActive: true,
    }
    members.push(member)

    // 8% abonementsiz
    if (rnd() < 0.08) continue

    const tariff = pick(activeTariffs, rnd)
    const soldDaysAgo = Math.floor(rnd() * 100)
    const soldAt = now.subtract(soldDaysAgo, 'day')
    let status: Subscription['status'] = 'active'

    const startDate = soldAt.format('YYYY-MM-DD')
    const duration = tariff.durationDays ?? 30
    const endDate = addDays(startDate, duration)

    const price = tariff.price
    const discountPercent = rnd() < 0.2 ? (rnd() < 0.7 ? 5 : 10) : 0
    const discountAmount = Math.round((price * discountPercent) / 100)
    const totalPrice = price - discountAmount

    const paidRatio = rnd()
    let paidAmount: number
    if (paidRatio > 0.82) paidAmount = totalPrice // to'liq
    else if (paidRatio > 0.7) paidAmount = Math.round(totalPrice * 0.5 / 1000) * 1000
    else paidAmount = totalPrice

    const remainingVisits = tariff.visitsLimit
      ? Math.max(0, tariff.visitsLimit - Math.floor(rnd() * tariff.visitsLimit))
      : null

    const daysLeft = daysBetween(today(), endDate)
    if (daysLeft < 0) status = 'expired'
    else if (remainingVisits !== null && remainingVisits <= 0) status = 'exhausted'

    const sub: Subscription = {
      id: `s_${i}`,
      memberId: member.id,
      tariffId: tariff.id,
      tariffName: tariff.name,
      priceSnapshot: price,
      discountAmount,
      discountPercent,
      discountReason: discountPercent > 0 ? (rnd() < 0.5 ? 'Doimiy mijoz' : 'Talaba') : undefined,
      totalPrice,
      paidAmount,
      debtDueDate: paidAmount < totalPrice ? addDays(startDate, settings.debtTermDays) : null,
      startDate,
      endDate,
      remainingVisits,
      status,
      isImported: false,
      awaitingDiscountApproval: false,
      createdAt: soldAt.toISOString(),
    }
    subscriptions.push(sub)

    if (paidAmount > 0) {
      payments.push({
        id: `p_${i}`,
        number: String(i).padStart(5, '0'),
        shiftId: null,
        memberId: member.id,
        subscriptionId: sub.id,
        amount: paidAmount,
        splits: [{ method: paidAmount % 3 === 0 ? 'terminal' : 'cash', amount: paidAmount }],
        method: paidAmount % 3 === 0 ? 'terminal' : 'cash',
        status: 'paid',
        kind: 'subscription',
        createdBy: 'u_reception',
        createdAt: soldAt.toISOString(),
      })
    }

    // Tashriflar
    const visits = Math.floor(rnd() * 12)
    for (let v = 0; v < visits; v++) {
      const at = now.subtract(Math.floor(rnd() * 40), 'day')
      const hour = Math.floor(rnd() * 14) + 7
      const checkedInAt = at.hour(hour).minute(Math.floor(rnd() * 60))
      checkIns.push({
        id: `ci_${i}_${v}`,
        memberId: member.id,
        memberName: member.fullName,
        subscriptionId: sub.id,
        checkedInAt: checkedInAt.toISOString(),
        checkedOutAt: checkedInAt.add(60 + Math.floor(rnd() * 60), 'minute').toISOString(),
        isCancelled: false,
        result: 'green',
        visitsLeftAfter: remainingVisits,
      })
    }

    // Bugungi tashriflar — bir qismi hali zalda (auto-checkout hali ishlamagan)
    if (status === 'active' && rnd() < 0.32) {
      const minutesAgo = Math.floor(rnd() * 170) + 5
      const checkedInAt = now.subtract(minutesAgo, 'minute')
      if (checkedInAt.hour() >= 6) {
        checkIns.push({
          id: `ci_today_${i}`,
          memberId: member.id,
          memberName: member.fullName,
          subscriptionId: sub.id,
          checkedInAt: checkedInAt.toISOString(),
          checkedOutAt: minutesAgo > settings.autoCheckoutHours * 60 ? checkedInAt.add(settings.autoCheckoutHours, 'hour').toISOString() : null,
          isCancelled: false,
          result: 'green',
          visitsLeftAfter: remainingVisits,
        })
      }
    }
  }

  // Muzlatishlar namunasi
  const freezeTarget = subscriptions.find((s) => s.status === 'active')
  if (freezeTarget) {
    const f: Freeze = {
      id: 'fz_1',
      subscriptionId: freezeTarget.id,
      memberId: freezeTarget.memberId,
      startDate: addDays(today(), -20),
      endDate: addDays(today(), -11),
      days: 10,
      reason: 'Kasallik taʼtilga chiqdi',
      createdBy: 'u_reception',
      createdAt: now.subtract(21, 'day').toISOString(),
    }
    freezes.push(f)
  }

  // Xarajatlar — realistik oylik byudjet (60 kunlik davr uchun)
  const expenses: Expense[] = []
  const expenseCats: Expense['category'][] = ['utilities', 'cleaning', 'equipment', 'marketing', 'other']
  // oylik ijara: har oy boshida bitta yozuv
  for (const monthsAgo of [1, 0]) {
    const rentDay = now.subtract(monthsAgo, 'month').date(1)
    expenses.push({
      id: `e_rent_${monthsAgo}`,
      category: 'rent',
      amount: 12000000,
      expenseDate: rentDay.format('YYYY-MM-DD'),
      comment: 'Zal ijara to‘lovi (oylik)',
      source: 'manual',
      createdBy: 'u_director',
      createdAt: rentDay.toISOString(),
    })
  }
  for (let i = 0; i < 14; i++) {
    const cat = expenseCats[Math.floor(rnd() * expenseCats.length)]
    const day = now.subtract(Math.floor(rnd() * 60), 'day')
    expenses.push({
      id: `e_${i}`,
      category: cat,
      amount:
        (cat === 'utilities' ? 900000 : cat === 'equipment' ? 1800000 : cat === 'cleaning' ? 350000 : 500000) +
        Math.floor(rnd() * 400000),
      expenseDate: day.format('YYYY-MM-DD'),
      comment:
        cat === 'rent'
          ? 'Zal ijara to‘lovi'
          : cat === 'utilities'
            ? 'Elektr va suv'
            : cat === 'cleaning'
              ? 'Tozalash xizmati'
              : cat === 'equipment'
                ? 'Jihoz taʼmiri'
                : cat === 'marketing'
                  ? 'Instagram reklama'
                  : 'Boshqa xarajat',
      source: 'manual',
      createdBy: 'u_director',
      createdAt: day.toISOString(),
    })
  }
  expenses.push({
    id: 'e_salary_1',
    category: 'salary',
    amount: 3000000,
    expenseDate: addDays(today(), -35),
    comment: 'Maosh: Bekzod Toshmatov (oylik)',
    source: 'salary',
    createdBy: 'u_director',
    createdAt: now.subtract(35, 'day').toISOString(),
  })

  // Smenalar
  const shifts: CashShift[] = []
  for (let i = 6; i >= 1; i--) {
    const day = now.subtract(i, 'day')
    const open = day.hour(8).minute(0)
    const close = day.hour(22).minute(0)
    const expected = 400000 + Math.floor(rnd() * 900000)
    shifts.push({
      id: `sh_${i}`,
      openedBy: 'u_reception',
      openedAt: open.toISOString(),
      openingCash: 500000,
      expectedCash: expected,
      actualCash: i === 3 ? expected - 30000 : expected,
      difference: i === 3 ? -30000 : 0,
      closedAt: close.toISOString(),
      closedBy: 'u_reception',
      comment: i === 3 ? 'Kassir kamomad' : undefined,
    })
  }
  // Bugungi ochiq smena
  const todayOpen = now.hour(8).minute(5)
  const todayShift: CashShift = {
    id: 'sh_today',
    openedBy: 'u_reception',
    openedAt: todayOpen.toISOString(),
    openingCash: 500000,
    expectedCash: null,
    actualCash: null,
    difference: null,
    closedAt: null,
  }
  shifts.push(todayShift)

  // Bugungi to'lovlar smenaga bog'lanadi
  const todayKey = today()
  payments.forEach((p) => {
    if (dayjs(p.createdAt).tz(TZ).format('YYYY-MM-DD') === todayKey) p.shiftId = todayShift.id
  })

  // Jadval
  const schedules: Schedule[] = [
    { id: 'sch_1', trainerId: 'tr_1', title: 'CrossFit', dayOfWeek: 1, startTime: '18:00', durationMin: 60, capacity: 15, isActive: true },
    { id: 'sch_2', trainerId: 'tr_1', title: 'Functional training', dayOfWeek: 3, startTime: '19:00', durationMin: 60, capacity: 12, isActive: true },
    { id: 'sch_3', trainerId: 'tr_1', title: 'CrossFit', dayOfWeek: 5, startTime: '18:00', durationMin: 60, capacity: 15, isActive: true },
    { id: 'sch_4', trainerId: 'tr_2', title: 'Yoga', dayOfWeek: 2, startTime: '09:00', durationMin: 60, capacity: 20, isActive: true },
    { id: 'sch_5', trainerId: 'tr_2', title: 'Pilates', dayOfWeek: 4, startTime: '10:00', durationMin: 60, capacity: 18, isActive: true },
    { id: 'sch_6', trainerId: 'tr_2', title: 'Yoga', dayOfWeek: 6, startTime: '09:00', durationMin: 60, capacity: 20, isActive: true },
    { id: 'sch_7', trainerId: 'tr_3', title: 'Boks', dayOfWeek: 2, startTime: '20:00', durationMin: 75, capacity: 14, isActive: true },
    { id: 'sch_8', trainerId: 'tr_3', title: 'Boks', dayOfWeek: 4, startTime: '20:00', durationMin: 75, capacity: 14, isActive: true },
    { id: 'sch_9', trainerId: 'tr_4', title: 'Kuch tayyorgarligi', dayOfWeek: 6, startTime: '11:00', durationMin: 60, capacity: 10, isActive: true },
  ]

  // 2 haftalik sessiyalar
  const classSessions: ClassSession[] = []
  const attendances: Attendance[] = []
  const weekStart = now.startOf('isoWeek')
  for (let w = -2; w <= 1; w++) {
    for (const sch of schedules) {
      const day = weekStart.add(w, 'week').add(sch.dayOfWeek - 1, 'day')
      const [h, m] = sch.startTime.split(':').map(Number)
      const start = day.hour(h).minute(m)
      if (start.isAfter(now.add(7, 'day'))) continue
      const isPast = start.isBefore(now)
      const session: ClassSession = {
        id: `cs_${sch.id}_${w}`,
        scheduleId: sch.id,
        trainerId: sch.trainerId,
        title: sch.title,
        sessionDate: day.format('YYYY-MM-DD'),
        startTime: sch.startTime,
        durationMin: sch.durationMin,
        status: isPast ? (rnd() < 0.08 ? 'cancelled' : 'completed') : 'scheduled',
      }
      classSessions.push(session)
      if (isPast && session.status === 'completed') {
        const enrolled = 3 + Math.floor(rnd() * 6)
        for (let k = 0; k < enrolled; k++) {
          const m = members[Math.floor(rnd() * members.length)]
          attendances.push({
            id: uid('at'),
            sessionId: session.id,
            memberId: m.id,
            memberName: m.fullName,
            status: rnd() < 0.8 ? 'present' : rnd() < 0.5 ? 'late' : 'absent',
          })
        }
      }
    }
  }

  // Maosh to'lovlari
  const salaryPayments: SalaryPayment[] = [
    {
      id: 'sal_1',
      trainerId: 'tr_3',
      trainerName: 'Bekzod Toshmatov',
      periodFrom: addDays(today(), -65),
      periodTo: addDays(today(), -35),
      amount: 3000000,
      sessionsCount: 0,
      status: 'paid',
      paidAt: now.subtract(35, 'day').toISOString(),
      expenseId: 'e_salary_1',
    },
  ]

  const auditLogs: AuditLog[] = []
  const approvals: Approval[] = []

  // Tasdiq kutayotgan namunali so'rovlar
  approvals.push({
    id: 'ap_1',
    type: 'discount',
    status: 'pending',
    memberId: members[3]?.id,
    memberName: members[3]?.fullName,
    subscriptionId: subscriptions[2]?.id,
    amount: 90000,
    discountPercent: 20,
    reason: 'Talaba, 3 oylik oldindan to‘lov',
    requestedBy: 'u_reception',
    requestedByName: 'Dilnoza Yusupova',
    requestedAt: now.subtract(2, 'hour').toISOString(),
  })
  approvals.push({
    id: 'ap_2',
    type: 'void',
    status: 'pending',
    memberId: members[5]?.id,
    memberName: members[5]?.fullName,
    paymentId: payments[4]?.id,
    amount: payments[4]?.amount ?? 450000,
    reason: 'Xato to‘lov — mijoz boshqa tarif olgan',
    requestedBy: 'u_reception',
    requestedByName: 'Dilnoza Yusupova',
    requestedAt: now.subtract(40, 'minute').toISOString(),
  })

  // ---- Mijoz kabineti uchun demo hisoblar ----
  // Har bir a'zoga login berilmaydi — faqat 3 tasiga (demo uchun)
  const portalMembers = members.filter((_, i) => i % 3 === 0).slice(0, 3)
  const memberAccounts: UserRecord[] = portalMembers.map((m, idx) => ({
    id: `u_member_${idx + 1}`,
    fullName: m.fullName,
    login: `member${idx + 1}`,
    password: hashSecret('member123'),
    role: 'member',
    language: 'uz',
    isActive: true,
    phone: m.phone,
    memberId: m.id,
  }))
  users.push(...memberAccounts)

  // ---- Trenerlarni a'zolarga biriktirish (demo) ----
  const trainerIds = trainers.map((t) => t.id)
  members.forEach((m, idx) => {
    // ~60% a'zoga trener biriktirilgan
    if (idx % 5 !== 0) {
      m.trainerId = trainerIds[idx % trainerIds.length]
    }
  })

  // ---- Sport mahsulotlari (POS) ----
  const products: Product[] = [
    { id: 'pr_1', name: 'Whey Protein 2kg', category: 'supplement', price: 850000, cost: 620000, stock: 12, lowStockAt: 3, sku: 'SUP-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_2', name: 'Creatine monohydrate 300g', category: 'supplement', price: 280000, cost: 190000, stock: 20, lowStockAt: 5, sku: 'SUP-002', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_3', name: 'BCAA 2:1:1', category: 'supplement', price: 320000, cost: 235000, stock: 3, lowStockAt: 4, sku: 'SUP-003', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_4', name: 'Protein bar', category: 'food', price: 25000, cost: 15000, stock: 60, lowStockAt: 10, sku: 'FOOD-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_5', name: 'Energetik ichimlik 500ml', category: 'drink', price: 18000, cost: 11000, stock: 48, lowStockAt: 12, sku: 'DRK-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_6', name: 'Suv 1L', category: 'drink', price: 6000, cost: 3500, stock: 90, lowStockAt: 20, sku: 'DRK-002', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_7', name: "Sport qo'lqop", category: 'gear', price: 180000, cost: 120000, stock: 8, lowStockAt: 3, sku: 'GER-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_8', name: 'Sakrash arqoni', category: 'gear', price: 65000, cost: 40000, stock: 2, lowStockAt: 5, sku: 'GER-002', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_9', name: 'Klub futbolka', category: 'apparel', price: 220000, cost: 140000, stock: 15, lowStockAt: 4, sku: 'APP-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
    { id: 'pr_10', name: 'Shaker', category: 'accessory', price: 45000, cost: 28000, stock: 25, lowStockAt: 6, sku: 'ACC-001', isActive: true, createdAt: now.subtract(60, 'day').toISOString() },
  ]

  // namuna sotuvlar
  const productSales: ProductSale[] = []
  for (let i = 0; i < 8; i++) {
    const p = products[Math.floor(rnd() * products.length)]
    const qty = 1 + Math.floor(rnd() * 2)
    const day = now.subtract(Math.floor(rnd() * 20), 'day').hour(10 + Math.floor(rnd() * 10))
    const buyer = rnd() < 0.6 ? members[Math.floor(rnd() * members.length)] : null
    const lineTotal = p.price * qty
    productSales.push({
      id: `sale_${i}`,
      number: String(1000 + i),
      shiftId: null,
      memberId: buyer?.id,
      memberName: buyer?.fullName,
      items: [{ productId: p.id, productName: p.name, unitPrice: p.price, quantity: qty, lineTotal }],
      subtotal: lineTotal,
      discountAmount: 0,
      total: lineTotal,
      splits: [{ method: rnd() < 0.7 ? 'cash' : 'terminal', amount: lineTotal }],
      method: rnd() < 0.7 ? 'cash' : 'terminal',
      status: 'paid',
      costTotal: p.cost * qty,
      profit: lineTotal - p.cost * qty,
      channel: 'pos',
      createdBy: 'u_reception',
      createdAt: day.toISOString(),
    })
  }

  const counters = {
    payment: payments.reduce((max, p) => Math.max(max, Number(p.number) || 0), 0),
    checkin: checkIns.length,
    member: members.length,
    sale: 1008,
  }

  return {
    version: SCHEMA_VERSION,
    users,
    members,
    tariffs,
    subscriptions,
    freezes,
    checkIns,
    shifts,
    payments,
    expenses,
    trainers,
    schedules,
    classSessions,
    attendances,
    salaryPayments,
    approvals,
    products,
    productSales,
    auditLogs,
    settings,
    counters,
  }
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */
let cache: DB | null = null
/** Oxirgi yozilgan/o'qilgan JSON — o'zgarish bor-yo'qligini aniqlash uchun */
let lastPersistedRaw: string | null = null

/**
 * Vaqtga bog'liq avtomatik yangilanishlar:
 *  - `autoCheckoutHours`dan oshgan tashriflar yopiladi (avto-chiqish);
 *  - muddati tugagan abonementlar `expired` holatiga o'tadi.
 * Har `getDB()` chaqiruvida bir marta (kuniga) ishlaydi.
 */
function sweep(db: DB) {
  const now = dayjs().tz(TZ)
  const key = now.format('YYYY-MM-DD')
  const meta = db as DB & { _sweptOn?: string }
  if (meta._sweptOn === key) return
  meta._sweptOn = key

  // Eski seed'dagi avto-checkout bilan bir xil mantiq
  const hours = db.settings.autoCheckoutHours
  for (const c of db.checkIns) {
    if (!c.checkedOutAt && !c.isCancelled) {
      const limit = dayjs(c.checkedInAt).add(hours, 'hour')
      if (now.isAfter(limit)) c.checkedOutAt = limit.toISOString()
    }
  }

  for (const s of db.subscriptions) {
    if (s.status === 'active' && s.endDate) {
      if (daysBetween(today(), s.endDate) < 0) s.status = 'expired'
    }
  }
}

/**
 * Eski sxemani yangisiga ko'chiradi — foydalanuvchi ma'lumoti yo'qolmaydi.
 * v1 → v2: `counters.payment` haqiqiy eng katta chek raqamidan hisoblanadi
 * (avval `payments.length` edi va seed raqamlari bilan to'qnashardi).
 */
function migrate(parsed: DB): DB {
  const db = parsed
  if (db.version < 2) {
    db.counters = db.counters ?? { payment: 0, checkin: 0, member: 0, sale: 0 }
    db.counters.payment = (db.payments ?? []).reduce(
      (max, p) => Math.max(max, Number(p.number) || 0),
      0,
    )
    db.version = 2
  }
  return db
}

export function getDB(): DB {
  if (cache) return cache
  const read = (key: string): DB | null => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return null
      const parsed = JSON.parse(raw) as DB
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.members)) return null
      return migrate(parsed)
    } catch {
      return null
    }
  }

  cache = read(DB_KEY)
  if (!cache) {
    // Yangi kalit bo'sh — eski versiyadan ko'chirib olamiz
    for (const legacy of LEGACY_DB_KEYS) {
      const old = read(legacy)
      if (old) {
        cache = old
        break
      }
    }
  }
  if (!cache) {
    cache = seed()
  }
  persist()
  sweep(cache)
  return cache
}

export function persist() {
  if (!cache) return
  try {
    const raw = JSON.stringify(cache)
    localStorage.setItem(DB_KEY, raw)
    lastPersistedRaw = raw
  } catch (e) {
    // Ma'lumot jimgina yo'qolmasin — foydalanuvchiga xabar beramiz
    console.error('DB saqlanmadi (localStorage kvotasi to‘ldi?)', e)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('fitcrm:persist-error', { detail: 'Ma’lumot saqlanmadi: xotira to‘ldi' }),
      )
    }
  }
}

const deepCopy = <T,>(v: T): T =>
  typeof structuredClone === 'function' ? structuredClone(v) : (JSON.parse(JSON.stringify(v)) as T)

export function mutate<T>(fn: (db: DB) => T): T {
  const db = getDB()
  const backup = deepCopy(db)
  try {
    const result = fn(db)
    persist()
    return result
  } catch (e) {
    // Xato bo'lsa yarim yozilgan holat qolmasin — xotirani orqaga qaytaramiz
    cache = backup
    throw e
  }
}

export function resetDB() {
  cache = seed()
  persist()
  // Bloklangan urinishlar ham tozalanadi — aks holda yangi baza "bloklangan" qoladi
  try {
    localStorage.removeItem('fitcrm.pinAttempts')
    localStorage.removeItem('fitcrm.login_attempts')
  } catch {
    /* storage mavjud bo'lmasa muhim emas */
  }
}

/** Faqat testlar uchun: modul keshi va localStorage'ni tozalaydi */
export function __resetDbCacheForTests() {
  cache = null
}

/**
 * Boshqa tab bazani o'zgartirgan bo'lsa, keshni localStorage'dan qayta yuklaydi.
 * `storage` event shu funksiyani chaqiradi. Buzilgan JSON keshni buzmaydi.
 */
export function syncFromStorage(): boolean {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) return false
    if (raw === lastPersistedRaw) return false
    const parsed = JSON.parse(raw) as DB
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.members)) return false
    cache = migrate(parsed)
    lastPersistedRaw = raw
    return true
  } catch {
    // Buzilgan yozuv — joriy keshni saqlab qolamiz
    return false
  }
}


