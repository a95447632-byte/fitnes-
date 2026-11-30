import type { Permission, Role, User } from '@/shared/types'

/**
 * Rol → huquqlar jadvali.
 * TZ: menyu va tugmalar rolga qarab yashiriladi, lekin huquq backend'da ham tekshiriladi.
 * Bu fayl frontend uchun "backend bilan bir xil" yagona manba bo'lib xizmat qiladi.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  director: [
    'members.view',
    'members.create',
    'members.edit',
    'subscriptions.sell',
    'subscriptions.freeze',
    'checkin.use',
    'cashbox.use',
    'discount.upTo10',
    'discount.any',
    'payments.create',
    'payments.void',
    'payments.refund',
    'expenses.view',
    'expenses.create',
    'schedule.view',
    'schedule.manage',
    'attendance.mark',
    'trainers.view',
    'trainers.manage',
    'salaries.pay',
    'tariffs.view',
    'tariffs.manage',
    'reports.view',
    'reports.netProfit',
    'reports.export',
    'approvals.view',
    'approvals.decide',
    'users.manage',
    'settings.manage',
    'import.members',
    'audit.view',
  ],
  reception: [
    'members.view',
    'members.create',
    'members.edit',
    'subscriptions.sell',
    'subscriptions.freeze',
    'checkin.use',
    'cashbox.use',
    'discount.upTo10',
    'payments.create',
    'schedule.view',
    'attendance.mark',
    'tariffs.view',
    'payments.void', // faqat SO'ROV yuborish uchun — tasdiqlash huquqi yo'q
  ],
  trainer: ['schedule.view', 'attendance.mark', 'members.view'],
  // Mijoz faqat o'z kabinetini ko'radi — boshqa hech qanday sahifaga ruxsat yo'q
  member: ['portal.self'],
}


export function can(user: User | null | undefined, permission: Permission): boolean {
  if (!user) return false
  return ROLE_PERMISSIONS[user.role].includes(permission)
}

/** Resepshn to'lovni o'chira olmaydi — faqat so'rov yuboradi */
export function canVoidDirectly(user: User | null | undefined): boolean {
  return user?.role === 'director'
}



export interface NavItem {
  to: string
  labelKey: string
  icon: string
  roles: Role[]
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/checkin', labelKey: 'nav.checkin', icon: 'scan', roles: ['director', 'reception'] },
  { to: '/members', labelKey: 'nav.members', icon: 'users', roles: ['director', 'reception'] },
  { to: '/tariffs', labelKey: 'nav.tariffs', icon: 'tag', roles: ['director', 'reception'] },
  { to: '/cashbox', labelKey: 'nav.cashbox', icon: 'wallet', roles: ['director', 'reception'] },
  { to: '/pos', labelKey: 'nav.pos', icon: 'receipt', roles: ['director', 'reception'] },
  { to: '/my-clients', labelKey: 'nav.myClients', icon: 'users', roles: ['trainer'] },
  { to: '/expenses', labelKey: 'nav.expenses', icon: 'receipt', roles: ['director'] },
  { to: '/schedule', labelKey: 'nav.schedule', icon: 'calendar', roles: ['director', 'reception', 'trainer'] },
  { to: '/trainers', labelKey: 'nav.trainers', icon: 'dumbbell', roles: ['director'] },
  { to: '/reports', labelKey: 'nav.reports', icon: 'chart', roles: ['director'] },
  { to: '/approvals', labelKey: 'nav.approvals', icon: 'check', roles: ['director'] },
  { to: '/settings', labelKey: 'nav.settings', icon: 'settings', roles: ['director'] },
]

/** Mijoz kabineti menyusi — alohida layout */
export interface PortalNavItem {
  to: string
  labelKey: string
  icon: string
}

export const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { to: '/my', labelKey: 'portal.nav.home', icon: 'chart' },
  { to: '/my/subscription', labelKey: 'portal.nav.subscription', icon: 'tag' },
  { to: '/my/payments', labelKey: 'portal.nav.payments', icon: 'money' },
  { to: '/my/visits', labelKey: 'portal.nav.visits', icon: 'clock' },
  { to: '/my/tariffs', labelKey: 'portal.nav.tariffs', icon: 'receipt' },
  { to: '/my/schedule', labelKey: 'portal.nav.schedule', icon: 'calendar' },
  { to: '/my/profile', labelKey: 'portal.nav.profile', icon: 'users' },
]

