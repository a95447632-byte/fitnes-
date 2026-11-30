import { create } from 'zustand'
import type { Lang, User } from '@/shared/types'
import { setLang as applyLang } from '@/shared/i18n'
import { createJwt, decodeJwt } from '@/api/jwt'
import { getDB } from '@/api/db'

const AUTH_KEY = 'fitcrm.auth'
const IDLE_MS = 12 * 60 * 60 * 1000

interface StoredAuth {
  userId: string
  lastActivity: number
  exp: number
}

interface AuthState {
  user: User | null
  accessToken: string | null
  lastActivity: number
  login: (user: User, token: string) => void
  logout: () => void
  touch: () => void
  isExpired: () => boolean
  setLanguage: (lang: Lang) => void
  refreshUser: () => void
}

/**
 * Saqlangan sessiyadan foydalanuvchini tiklaydi.
 * XAVFSIZLIK: rol/ma'lumot localStorage'dan emas, har safar DB'dan o'qiladi —
 * localStorage'dagi `role` ni qo'lda o'zgartirib huquq oshirib bo'lmaydi.
 */
function resolveUser(userId: string): User | null {
  const rec = getDB().users.find((u) => u.id === userId && u.isActive)
  if (!rec) return null
  const { password: _pw, pin: _pin, lastLogin: _ll, ...rest } = rec
  void _pw
  void _pin
  void _ll
  return rest as User
}

function readStored(): { user: User | null; token: string | null; lastActivity: number; exp: number } {
  const empty = { user: null, token: null, lastActivity: 0, exp: 0 }
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<StoredAuth>
    if (!parsed.userId) return empty
    const exp = parsed.exp ?? 0
    const lastActivity = parsed.lastActivity ?? 0
    const idleExpired = Date.now() - lastActivity > IDLE_MS
    const tokenExpired = !exp || Date.now() >= exp
    if (idleExpired || tokenExpired) {
      localStorage.removeItem(AUTH_KEY)
      return empty
    }
    const user = resolveUser(parsed.userId)
    if (!user) {
      localStorage.removeItem(AUTH_KEY)
      return empty
    }
    const remaining = Math.max(60, Math.floor((exp - Date.now()) / 1000))
    return {
      user,
      token: createJwt(user, remaining),
      lastActivity,
      exp,
    }
  } catch {
    return empty
  }
}

const initial = readStored()

function persistAuth(userId: string, lastActivity: number, exp: number) {
  const payload: StoredAuth = { userId, lastActivity, exp }
  localStorage.setItem(AUTH_KEY, JSON.stringify(payload))
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  accessToken: initial.token,
  lastActivity: initial.lastActivity,
  login: (user, token) => {
    const lastActivity = Date.now()
    const exp = lastActivity + IDLE_MS
    persistAuth(user.id, lastActivity, exp)
    if (user.language) applyLang(user.language)
    set({ user, accessToken: token, lastActivity })
  },
  logout: () => {
    localStorage.removeItem(AUTH_KEY)
    set({ user: null, accessToken: null, lastActivity: 0 })
  },
  touch: () => {
    const { user, accessToken } = get()
    if (!user || !accessToken) return
    const lastActivity = Date.now()
    const exp = lastActivity + IDLE_MS
    persistAuth(user.id, lastActivity, exp)
    set({ lastActivity })
  },
  isExpired: () => {
    const { lastActivity, user, accessToken } = get()
    if (!user) return false
    if (Date.now() - lastActivity > IDLE_MS) return true
    const payload = decodeJwt(accessToken)
    if (!payload || typeof payload.exp !== 'number') return true
    return Math.floor(Date.now() / 1000) >= payload.exp
  },
  /** DB'dagi eng so'nggi rolni/ma'lumotni qayta o'qiydi (bloklangan hisobni ham chiqaradi) */
  refreshUser: () => {
    const { user } = get()
    if (!user) return
    const fresh = resolveUser(user.id)
    if (!fresh) {
      get().logout()
      return
    }
    set({ user: fresh })
    if (fresh.language) applyLang(fresh.language)
  },
  setLanguage: (lang) => {
    applyLang(lang)
    const { user, lastActivity } = get()
    if (user) {
      const nextUser: User = { ...user, language: lang }
      persistAuth(user.id, lastActivity, lastActivity + IDLE_MS)
      set({ user: nextUser })
      // DB'dagi foydalanuvchi yozuvini ham yangilaymiz
      const rec = getDB().users.find((u) => u.id === user.id)
      if (rec) rec.language = lang
    }
  },
}))


