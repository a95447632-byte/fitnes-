/**
 * Mijoz o'zi ro'yxatdan o'tadi — oddiy veb-saytlardagi kabi.
 *
 *  - Email YOKI telefon raqam bilan (kamida bittasi majburiy)
 *  - Hech qanday "taklif kodi" / token kerak emas
 *  - Xodimlar (direktor/resepshn/trener) bu yerdan ro'yxatdan o'ta OLMAYDI —
 *    ularga hisob faqat direktor tomonidan beriladi.
 */
import type { Gender, Lang, Member, User } from '@/shared/types'
import { getDB, mutate, type UserRecord } from '@/api/db'
import { nowIso } from '@/shared/lib/date'
import { hashSecret, normalizePhone, sleep, uid } from '@/shared/lib/utils'
import { ApiError } from '@/api/errors'
import type { AuthResult } from '@/api/client'
import { createJwt } from '@/api/jwt'
import { httpRequest, isRemoteApiEnabled } from '@/api/http'

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

export function normalizeEmail(raw: string): string | null {
  const e = raw.trim().toLowerCase()
  if (!e) return null
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e) ? e : null
}


export interface SignupInput {
  fullName: string
  phone?: string
  email?: string
  password: string
  gender?: Gender
  birthDate?: string
  language?: Lang
  consent: boolean
}

export const signupApi = {
  /** Email band yoki yo'qligini oldindan tekshirish */
  async checkEmail(email: string): Promise<{ available: boolean }> {
    await sleep(150)
    const normalized = normalizeEmail(email)
    if (!normalized) return { available: false }
    const db = getDB()
    const taken =
      db.users.some((u) => u.email?.toLowerCase() === normalized) ||
      db.members.some((m) => m.email?.toLowerCase() === normalized)
    return { available: !taken }
  },

  async register(input: SignupInput): Promise<AuthResult> {
    if (isRemoteApiEnabled()) {
      return httpRequest<AuthResult>('POST', '/auth/register', input)
    }
    await sleep(380)

    // --- validatsiya
    if (!input.consent) throw new ApiError('consent_required', 'Rozilik kerak')
    if (input.password.length < 8) throw new ApiError('weak_password', 'Parol kamida 8 belgi')
    if (input.fullName.trim().length < 3) throw new ApiError('invalid_name', 'Ism to`liq emas')

    const email = input.email?.trim() ? normalizeEmail(input.email) : null
    const phone = input.phone?.trim() ? normalizePhone(input.phone) : null

    if (input.email?.trim() && !email) throw new ApiError('invalid_email', 'Email formati xato')
    if (input.phone?.trim() && !phone) throw new ApiError('invalid_phone', 'Telefon formati xato')
    if (!email && !phone) throw new ApiError('contact_required', 'Email yoki telefon kerak')

    return mutate((db) => {
      if (email && (db.users.some((u) => u.email?.toLowerCase() === email) ||
                    db.members.some((m) => m.email?.toLowerCase() === email))) {
        throw new ApiError('duplicate_email', 'Bu email allaqachon ro`yxatda')
      }
      if (phone && db.members.some((m) => m.phone === phone)) {
        throw new ApiError('duplicate_phone', 'Bu telefon raqam allaqachon ro`yxatda')
      }

      // 1) A'zo yozuvi
      const member: Member = {
        id: uid('m'),
        fullName: input.fullName.trim(),
        phone: phone ?? '',
        email: email ?? undefined,
        gender: input.gender ?? 'male',
        birthDate: input.birthDate || undefined,
        createdAt: nowIso(),
        isActive: true,
        notes: "O'zi ro'yxatdan o'tdi (sayt)",
      }
      db.members.unshift(member)
      db.counters.member += 1

      // 2) Login: email bo'lsa email, aks holda telefon oxirgi 9 raqami
      const baseLogin = email ?? (phone ?? '').replace(/\D/g, '').slice(-9)
      let login = baseLogin
      let n = 1
      while (db.users.some((u) => u.login.toLowerCase() === login.toLowerCase())) {
        n += 1
        login = `${baseLogin}${n}`
      }

      const rec: UserRecord = {
        id: uid('u'),
        fullName: member.fullName,
        login,
        password: hashSecret(input.password),
        role: 'member',
        language: input.language ?? 'uz',
        isActive: true,
        phone: member.phone || undefined,
        email: member.email,
        memberId: member.id,
        lastLogin: nowIso(),
      }
      db.users.push(rec)

      // 3) Boshlang'ich abonement YO'Q — tarifni resepshnda tanlaydi.
      //    Mijoz kabinetda "abonement yo'q" holatini va tariflar ro'yxatini ko'radi.

      db.auditLogs.unshift({
        id: uid('al'),
        userId: rec.id,
        userName: member.fullName,
        action: 'member.signup',
        entityType: 'member',
        entityId: member.id,
        newValue: email ?? phone ?? '',
        ip: 'local-client',
        createdAt: nowIso(),
      })

      const { password: _pw, ...rest } = rec
      void _pw
      const user = rest as User
      return clone({ user, accessToken: createJwt(user) })
    })
  },
}

