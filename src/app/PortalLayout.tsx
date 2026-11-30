import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { PORTAL_NAV_ITEMS } from '@/shared/lib/permissions'
import { Avatar, Badge, Button, Icon, LangToggle } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import { membersApi } from '@/api/client'
import type { Lang } from '@/shared/types'

export default function PortalLayout() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const logout = useAuthStore((s) => s.logout)
  const setLanguage = useAuthStore((s) => s.setLanguage)
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => setMobileOpen(false), [location.pathname])

  const { data: member } = useQuery({
    queryKey: ['portal', 'member', user.memberId],
    queryFn: () => membersApi.get(user.memberId!),
    enabled: !!user.memberId,
    staleTime: 30_000,
  })

  const changeLang = (lang: Lang) => {
    setLanguage(lang)
    void i18n.changeLanguage(lang)
  }

  const doLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const navContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-coal-950">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/[0.06] blur-3xl"
      />

      <div className="relative flex items-center gap-3 border-b border-white/[0.08] px-4 py-4.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ink-950 shadow-soft">
          <Icon name="dumbbell" className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="display-head truncate text-[15.5px] leading-none text-white">{t('app.club')}</p>
          <p className="mt-1 truncate text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-400">
            {t('portal.title')}
          </p>
        </div>
      </div>

      <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {PORTAL_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/my'}
            className={({ isActive }) =>
              cn('nav-link', isActive ? 'nav-link-active' : 'nav-link-idle')
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  name={item.icon}
                  className={cn('h-[18px] w-[18px]', isActive ? 'text-white' : 'text-ink-500')}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="relative border-t border-white/[0.07] p-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.04] p-2">
          <Avatar name={member?.fullName ?? user.fullName} src={member?.photoUrl} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold leading-tight text-white">
              {member?.fullName ?? user.fullName}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-ink-400">{t('roles.member')}</p>
          </div>
          <button
            onClick={doLogout}
            title={t('portal.logout')}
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
      <aside className="no-print sticky top-0 hidden h-screen w-[244px] shrink-0 border-r border-white/[0.06] bg-coal-950 lg:block">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-coal-950/60 backdrop-blur-sm animate-[fade-in_.15s_ease-out]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[264px] animate-slide-up shadow-pop">
            {navContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-15 items-center gap-3 border-b border-ink-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-xl p-2 text-ink-600 transition hover:bg-ink-100 lg:hidden"
            aria-label={t('common.menu')}
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Badge tone="brand" dot>
              {t('roles.member')}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <LangToggle value={i18n.language} onChange={changeLang} ariaLabel={t('common.language')} />
            <Button size="sm" variant="ghost" onClick={doLogout} className="lg:hidden" icon={<Icon name="logout" />}>
              <span className="sr-only">{t('portal.logout')}</span>
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <div key={location.pathname} className="animate-fade-in">
            <Outlet />
          </div>
        </main>

        <footer className="no-print border-t border-ink-200/70 bg-white/60 px-4 py-3 text-center text-[11px] font-medium text-ink-400">
          {t('app.club')} · {t('portal.title')}
        </footer>
      </div>
    </div>
  )
}
