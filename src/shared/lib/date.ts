import dayjs from 'dayjs'
import 'dayjs/locale/ru'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import relativeTime from 'dayjs/plugin/relativeTime'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import weekday from 'dayjs/plugin/weekday'
import isoWeek from 'dayjs/plugin/isoWeek'
import type { Lang } from '@/shared/types'

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.extend(relativeTime)
dayjs.extend(customParseFormat)
dayjs.extend(isSameOrBefore)
dayjs.extend(isSameOrAfter)
dayjs.extend(weekday)
dayjs.extend(isoWeek)

export const TZ = 'Asia/Tashkent'
export const DATE_FMT = 'YYYY-MM-DD'
export const DATETIME_FMT = 'YYYY-MM-DD HH:mm'

/** Serverdan kelgan ISO vaqtni Toshkent vaqtiga o'giradi */
export function d(value?: string | null) {
  return dayjs(value ?? undefined).tz(TZ)
}

export function today(): string {
  return dayjs().tz(TZ).format(DATE_FMT)
}

export function nowIso(): string {
  return dayjs().toISOString()
}

export function fmtDate(value?: string | null, _lang: Lang = 'uz'): string {
  if (!value) return '—'
  return d(value).format('DD.MM.YYYY')
}

export function fmtDateTime(value?: string | null): string {
  if (!value) return '—'
  return d(value).format('DD.MM.YYYY HH:mm')
}

export function fmtTime(value?: string | null): string {
  if (!value) return '—'
  if (/^\d{2}:\d{2}$/.test(value)) return value
  return d(value).format('HH:mm')
}

export function fmtWeekday(dateIso: string, lang: Lang = 'uz'): string {
  const mapUz = ['Ya', 'Du', 'Se', 'Cho', 'Pay', 'Ju', 'Sha']
  const mapRu = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  const idx = d(dateIso).day()
  return lang === 'ru' ? mapRu[idx] : mapUz[idx]
}

/**
 * Pul birligi suffiksi — i18n `changeLanguage`da yangilanadi.
 * date.ts i18n'ni import qilmaydi (test muhitida localStorage yo'q), shuning uchun setter orqali.
 */
let moneySuffix = "so'm"

export function setMoneyCurrency(lang: Lang | string): void {
  moneySuffix = lang === 'ru' ? 'сум' : "so'm"
}

/** Pul formati: 1 250 000 so'm / 1 250 000 сум (bitta funksiya, TZ talabi) */
export function formatMoney(value: number | null | undefined, opts?: { withCurrency?: boolean }): string {
  const withCurrency = opts?.withCurrency ?? true
  const n = Math.round(Number(value ?? 0))
  const s = n.toLocaleString('ru-RU').replace(/\u00A0/g, ' ')
  return withCurrency ? `${s} ${moneySuffix}` : s
}

export function formatNumber(value: number): string {
  return value.toLocaleString('ru-RU').replace(/\u00A0/g, ' ')
}

export function daysBetween(from: string, to: string): number {
  return d(to).startOf('day').diff(d(from).startOf('day'), 'day')
}

export function addDays(dateIso: string, days: number): string {
  return d(dateIso).add(days, 'day').format(DATE_FMT)
}

export function pluralDays(n: number, lang: Lang): string {
  if (lang === 'ru') {
    const mod10 = n % 10
    const mod100 = n % 100
    if (mod10 === 1 && mod100 !== 11) return `${n} день`
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} дня`
    return `${n} дней`
  }
  return `${n} kun`
}

export function ageYears(birthDate?: string): number | null {
  if (!birthDate) return null
  return d().diff(d(birthDate), 'year')
}

export { dayjs }
