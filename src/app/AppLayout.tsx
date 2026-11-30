import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { NAV_ITEMS, can } from '@/shared/lib/permissions'
import { Badge, Icon, LangToggle } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import { fmtTime, today } from '@/shared/lib/date'
import { approvalsApi, cashboxApi } from '@/api/client'
import type { Lang } from '@/shared/types'

/** Menyu guruhlari — mantiqiy bo'limlar */
const GROUPS: Array<{ key: string; labelKey: string; paths: string[] }> = [
  { key: 'daily', labelKey: 'navGroup.daily', paths: ['/checkin', '/members', '/my-clients'] },
  { key: 'sales', labelKey: 'navGroup.sales', paths: ['/pos', '/cashbox', '/tariffs'] },
  { key: 'operations', labelKey: 'navGroup.operations', paths: ['/schedule', '/trainers', '/expenses'] },
  { key: 'analytics', labelKey: 'navGroup.analytics', paths: ['/reports', '/approvals'] },
  { key: 'system', labelKey: 'navGroup.system', paths: ['/settings'] },
]

export default function AppLayout() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const logout = useAuthStore((s) => s.logout)
  const setLanguage = useAuthStore((s) => s.setLanguage)
  const setShift = useUiStore((s) => s.setShift)
  const shift = useUiStore((s) => s.shift)
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => setMobileOpen(false), [location.pathname])

  const { data: currentShift } = useQuery({
    queryKey: ['shift', 'current'],
    queryFn: () => cashboxApi.currentShift(),
    enabled: user.role !== 'trainer',
    refetchInterval: 60_000,
  })

  useEffect(() => setShift(currentShift ?? null), [currentShift, setShift])

  const { data: approvals } = useQuery({
    queryKey: ['approvals'],
    queryFn: () => approvalsApi.list(),
    enabled: user.role === 'director',
    refetchInterval: 45_000,
  })
  const pendingCount = approvals?.filter((a) => a.status === 'pending').length ?? 0

  const items = useMemo(
    () =>
      NAV_ITEMS.filter((item) => item.roles.includes(user.role)).filter((item) =>
        item.to === '/members' ? can(user, 'members.view') : true,
      ),
    [user],
  )

  const grouped = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        items: items.filter((i) => g.paths.includes(i.to)),
      })).filter((g) => g.items.length > 0),
    [items],
  )

  const initials = user.fullName
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  const changeLang = (lang: Lang) => {
    setLanguage(lang)
    void i18n.changeLanguage(lang)
  }

  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' })

  const navContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-coal-950">
      {/* Subtle top white/silver aura */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/[0.06] blur-3xl"
      />

      {/* Brend bloki */}
      <div className="relative flex items-center gap-3 border-b border-white/[0.08] px-4 py-4.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ink-950 shadow-soft">
          <Icon name="dumbbell" className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="display-head truncate text-[15.5px] leading-none text-white">{t('app.club')}</p>
          <p className="mt-1 truncate text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-400">
            {t('app.name')}
          </p>
        </div>
      </div>

      <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {grouped.map((group) => (
          <div key={group.key}>
            <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-500">
              {t(group.labelKey)}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn('nav-link', isActive ? 'nav-link-active' : 'nav-link-idle')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        name={item.icon}
                        className={cn(
                          'h-[18px] w-[18px] transition-colors',
                          isActive ? 'text-white' : 'text-ink-500 group-hover:text-ink-300',
                        )}
                      />
                      <span className="flex-1 truncate">{t(item.labelKey)}</span>
                      {item.to === '/approvals' && pendingCount > 0 && (
                        <span
                          className={cn(
                            'min-w-[20px] rounded-full px-1.5 py-0.5 text-center text-[10.5px] font-bold leading-none tabular',
                            isActive ? 'bg-white/25 text-white' : 'bg-brand-500 text-white',
                          )}
                        >
                          {pendingCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="relative space-y-2.5 border-t border-white/[0.07] p-3">
        {user.role !== 'trainer' && (
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[11.5px] font-medium',
              shift
                ? 'border-brand-500/35 bg-brand-500/10 text-brand-300'
                : 'border-white/[0.08] bg-white/[0.03] text-ink-400',
            )}
          >
            {shift ? (
              <span className="dot-live text-brand-400" aria-hidden>
                <span className="h-2 w-2 rounded-full bg-brand-400" />
              </span>
            ) : (
              <span className="h-2 w-2 rounded-full bg-ink-600" aria-hidden />
            )}
            <span className="flex-1 truncate">
              {shift ? `${t('cashbox.openedAt')} · ${fmtTime(shift.openedAt)}` : t('cashbox.noShift')}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.04] p-2">
          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-bold text-ink-950">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold leading-tight text-white">{user.fullName}</p>
            <p className="mt-0.5 truncate text-[10.5px] text-ink-400">{t(`roles.${user.role}`)}</p>
          </div>
          <button
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
            title={t('common.logout')}
            className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-danger-500/20 hover:text-danger-400"
          >
            <Icon name="logout" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-ink-50">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-[252px] shrink-0 border-r border-white/[0.06] bg-coal-950 lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-coal-950/60 backdrop-blur-sm animate-[fade-in_.15s_ease-out]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[268px] animate-slide-up shadow-pop">
            {navContent}
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-15 items-center gap-3 border-b border-ink-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-xl p-2 text-ink-600 transition hover:bg-ink-100 lg:hidden"
            aria-label={t('common.menu')}
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Badge tone="brand" dot className="hidden sm:inline-flex">
              {t(`roles.${user.role}`)}
            </Badge>
            <span className="tabular hidden text-[12px] font-medium text-ink-400 sm:inline">
              {today()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'director' && pendingCount > 0 && (
              <button
                onClick={() => navigate('/approvals')}
                className="inline-flex h-8.5 items-center gap-2 rounded-full border border-brand-500/40 bg-brand-50 px-3 text-[12px] font-semibold text-brand-800 transition hover:bg-brand-100"
              >
                <Icon name="clock" className="h-3.5 w-3.5 text-brand-600" />
                <span className="hidden sm:inline">{t('nav.approvals')}</span>
                <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular">
                  {pendingCount}
                </span>
              </button>
            )}

            <span className="tabular hidden rounded-full bg-ink-100/80 px-3 py-1 font-mono text-[12px] font-medium text-ink-600 sm:block">
              {timeStr}
            </span>

            <LangToggle
              value={i18n.language}
              onChange={changeLang}
              ariaLabel={t('common.language')}
            />

            <button
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
              className="rounded-xl p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 lg:hidden"
              title={t('common.logout')}
            >
              <Icon name="logout" className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
