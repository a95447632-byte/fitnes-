import clsx, { type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`
}

/**
 * Frontend demo/localStorage uchun deterministik xeshlash (parol/PIN ochiq matnda turmasligi uchun).
 * Real backendda bcrypt/argon2 ishlatiladi.
 */
export function hashSecret(raw: string): string {
  const salted = `fitcrm_v1::${raw}`
  let h1 = 0x811c9dc5
  let h2 = 0x811c9dc5
  for (let i = 0; i < salted.length; i++) {
    const c = salted.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= c + i
    h2 = Math.imul(h2, 0x01000193)
  }
  return `h$${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`
}

export function verifySecret(raw: string, stored?: string | null): boolean {
  if (!stored) return false
  if (stored.startsWith('h$')) return hashSecret(raw) === stored
  return raw === stored
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

/** Telefon raqamni +998XXXXXXXXX ko'rinishiga keltiradi */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 9) return `+998${digits}`
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`
  if (digits.length === 13 && digits.startsWith('0998')) return `+${digits.slice(1)}`
  return null
}

export function phoneIsValid(raw: string): boolean {
  return normalizePhone(raw) !== null
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max)
}

export function debounce<T extends (...args: never[]) => void>(fn: T, ms = 250) {
  let t: ReturnType<typeof setTimeout> | undefined
  return (...args: Parameters<T>) => {
    if (t) clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
}
