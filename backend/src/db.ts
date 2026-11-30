import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Database } from './types.js'

const DATA_DIR = path.resolve(process.cwd(), 'data')
const DB_FILE = path.join(DATA_DIR, 'db.json')

export function hashPassword(plain: string): string {
  return crypto.createHash('sha256').update(`olymp:${plain}`).digest('hex')
}

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`
}

export function todayDate(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' })
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function createSeedDatabase(): Database {
  const today = todayDate()
  return {
    users: [
      {
        id: 'u_director',
        fullName: 'Alisher Karimov',
        login: 'director',
        passwordHash: hashPassword('director123'),
        role: 'director',
        language: 'uz',
        isActive: true,
        phone: '+998901112233',
      },
      {
        id: 'u_reception',
        fullName: 'Madina Umarova',
        login: 'reception',
        passwordHash: hashPassword('reception123'),
        role: 'reception',
        language: 'uz',
        isActive: true,
        phone: '+998902223344',
      },
      {
        id: 'u_trainer',
        fullName: 'Sardor Rakhimov',
        login: 'trainer',
        passwordHash: hashPassword('trainer123'),
        role: 'trainer',
        language: 'uz',
        isActive: true,
        trainerId: 'tr_1',
        phone: '+998903334455',
      },
      {
        id: 'u_member1',
        fullName: 'Jasur Toshmatov',
        login: 'member1',
        passwordHash: hashPassword('member123'),
        role: 'member',
        language: 'uz',
        isActive: true,
        memberId: 'm_1',
        phone: '+998909998877',
      },
    ],
    members: [
      {
        id: 'm_1',
        fullName: 'Jasur Toshmatov',
        phone: '+998909998877',
        gender: 'male',
        cardUid: 'OLYMP-1001',
        facePersonId: 'FP-1001',
        createdAt: new Date().toISOString(),
        isActive: true,
      },
      {
        id: 'm_2',
        fullName: 'Dilnoza Saidova',
        phone: '+998907776655',
        gender: 'female',
        cardUid: 'OLYMP-1002',
        facePersonId: 'FP-1002',
        createdAt: new Date().toISOString(),
        isActive: true,
      },
    ],
    faceProfiles: [],
    tariffs: [
      {
        id: 't_1',
        name: '1 Oylik Cheksiz',
        type: 'days',
        durationDays: 30,
        visitsLimit: null,
        price: 450000,
        isActive: true,
      },
      {
        id: 't_2',
        name: '12 Mashg‘ulot',
        type: 'combined',
        durationDays: 30,
        visitsLimit: 12,
        price: 350000,
        isActive: true,
      },
      {
        id: 't_3',
        name: '3 Oylik VIP',
        type: 'days',
        durationDays: 90,
        visitsLimit: null,
        price: 1200000,
        isActive: true,
      },
    ],
    subscriptions: [
      {
        id: 's_1',
        memberId: 'm_1',
        tariffId: 't_1',
        tariffName: '1 Oylik Cheksiz',
        priceSnapshot: 450000,
        discountAmount: 0,
        discountPercent: 0,
        totalPrice: 450000,
        paidAmount: 450000,
        debtDueDate: null,
        startDate: today,
        endDate: addDays(today, 29),
        remainingVisits: null,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
    ],
    checkins: [],
    payments: [],
    shifts: [],
    settings: {
      expiringDays: 3,
      expiringVisits: 2,
      receptionDiscountLimit: 10,
      repeatVisitHours: 4,
      autoCheckoutHours: 3,
      clubName: 'OLYMP FITNESS CLUB',
    },
    counters: {
      payment: 1,
    },
  }
}

let cache: Database | null = null

export function getDb(): Database {
  if (cache) return cache
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(DB_FILE)) {
    cache = createSeedDatabase()
    saveDb(cache)
    return cache
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8')
  cache = JSON.parse(raw) as Database
  return cache
}

export function saveDb(db: Database): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8')
}

export function mutateDb<T>(fn: (db: Database) => T): T {
  const db = getDb()
  const result = fn(db)
  saveDb(db)
  return result
}
