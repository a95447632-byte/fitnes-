import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { useAuthStore } from '@/store/auth'
import { Badge, Card, CardHeader, Icon, Skeleton } from '@/shared/ui'
import { MemberAvatar } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { daysBetween, fmtDate, fmtDateTime, fmtTime, formatMoney, today } from '@/shared/lib/date'

export default function PortalHomePage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!

  const { data, isLoading, error } = useQuery({
    queryKey: ['portal', 'home', user.memberId],
    queryFn: () => portalApi.home(user),
    refetchInterval: 60_000,
  })

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }
  if (error || !data) {
    return <Card className="mx-auto max-w-5xl p-6 text-center text-sm text-ink-500">{t('common.error')}</Card>
  }

  const { member, active, upcoming, debtTotal, visitsThisMonth, lastVisit, inGym, nextSession, expiringWarning } = data
  const daysLeft = active?.endDate ? Math.max(0, daysBetween(today(), active.endDate)) : null

  const tone = !active
    ? 'gray'
    : active.status === 'frozen'
      ? 'blue'
      : expiringWarning
        ? 'yellow'
        : 'green'

  return (
    <div className="mx-auto max-w-5xl space-y-3.5">
      {/* Salomlashish — qora blok, lime aksent */}
      <div className="hero-surface">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-athletic-grid opacity-[0.18]" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-brand-400" />
        <div className="relative flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative">
              <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} size={52} />
              <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-coal-950 bg-brand-400" />
            </div>
            <div className="min-w-0">
              <p className="label-xs mb-1 text-ink-500">{t('portal.title')}</p>
              <h1 className="display-head truncate text-[20px] leading-none text-white sm:text-[24px]">
                {t('portal.greeting', { name: member.fullName.split(' ')[1] ?? member.fullName })}
              </h1>
            </div>
          </div>
          {inGym && (
            <span className="relative inline-flex items-center gap-1.5 bg-brand-400 px-2.5 py-1 text-3xs font-extrabold uppercase tracking-[0.14em] text-ink-950">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ink-950 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ink-950" />
              </span>
              {t('portal.inGym')}
            </span>
          )}
        </div>
      </div>

      {expiringWarning && (
        <div className="flex items-start gap-2 rounded-xl bg-warning-50 px-3.5 py-3 text-2sm text-warning-800 ring-1 ring-warning-200/70">
          <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{t('portal.expiringWarning')}</span>
          <Link to="/my/tariffs" className="shrink-0 font-semibold underline">
            {t('portal.tariffsTitle')}
          </Link>
        </div>
      )}

      {/* Asosiy abonement kartochkasi */}
      <Card className="overflow-hidden">
        <div className="relative p-4">
          <span
            aria-hidden
            className={cn(
              'absolute inset-y-0 left-0 w-1.5',
              tone === 'green' ? 'bg-brand-400' : tone === 'yellow' ? 'bg-amber-400' : tone === 'blue' ? 'bg-sky-400' : 'bg-ink-300',
            )}
          />
          <div className="flex flex-wrap items-start justify-between gap-2 pl-2">
            <div className="min-w-0">
              <p className="text-3xs font-extrabold uppercase tracking-[0.12em] text-ink-400">
                {active ? t('portal.activeSub') : t('portal.noActiveSub')}
              </p>
              {active ? (
                <p className="display-head mt-1 truncate text-[20px] leading-none text-ink-900">
                  {active.tariffName}
                </p>
              ) : (
                <p className="mt-1 text-2sm text-ink-500">{t('portal.noActiveHint')}</p>
              )}
            </div>
            {active && (
              <Badge tone={tone === 'gray' ? 'gray' : tone}>
                {t(`subscriptions.status.${active.status}`)}
              </Badge>
            )}
          </div>


          {active && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Stat label={t('portal.daysLeft')} value={daysLeft !== null ? String(daysLeft) : '—'} danger={daysLeft !== null && daysLeft <= 3} />
              <Stat
                label={t('portal.visitsLeft')}
                value={active.remainingVisits === null ? '∞' : String(active.remainingVisits)}
                danger={active.remainingVisits !== null && active.remainingVisits <= 2}
              />
              <Stat label={t('portal.validUntil')} value={fmtDate(active.endDate)} />
              <Stat
                label={t('portal.debt')}
                value={active.debtAmount > 0 ? formatMoney(active.debtAmount, { withCurrency: false }) : '0'}
                danger={active.debtAmount > 0}
              />
            </div>
          )}

          {active?.allowedFrom && active?.allowedTo && (
            <p className="mt-2.5 text-2xs text-ink-500">
              {t('portal.allowedTime')}: {active.allowedFrom} — {active.allowedTo}
            </p>
          )}
        </div>

        {debtTotal > 0 && (
          <div className="flex items-center gap-2 border-t border-danger-100 bg-danger-50 px-4 py-2.5 text-2sm text-danger-700">
            <Icon name="money" className="h-4 w-4 shrink-0" />
            <span className="flex-1 font-medium">
              {t('portal.debt')}: {formatMoney(debtTotal)}
            </span>
            <span className="text-2xs text-danger-500">{t('portal.debtHint')}</span>
          </div>
        )}
      </Card>

      {/* Kichik kartochkalar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MiniCard
          icon="scan"
          label={t('portal.visitsThisMonth')}
          value={String(visitsThisMonth)}
          tone="brand"
          to="/my/visits"
        />
        <MiniCard
          icon="clock"
          label={t('portal.lastVisit')}
          value={lastVisit ? fmtDateTime(lastVisit) : t('portal.never')}
          tone="default"
          to="/my/visits"
          small
        />
        <MiniCard
          icon="check"
          label={t('portal.inGym')}
          value={inGym ? t('common.yes') : t('common.no')}
          tone={inGym ? 'green' : 'default'}
          to="/my/visits"
        />
        <MiniCard
          icon="calendar"
          label={t('portal.nextSession')}
          value={
            nextSession
              ? `${fmtDate(nextSession.session.sessionDate)} · ${nextSession.session.startTime}`
              : t('portal.noUpcomingSession')
          }
          tone="default"
          to="/my/schedule"
          small
        />
      </div>

      {/* Keyingi abonement */}
      {upcoming && (
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-2xs font-semibold uppercase tracking-wide text-ink-400">{t('portal.upcoming')}</p>
              <p className="mt-0.5 text-sm font-bold text-ink-900">{upcoming.tariffName}</p>
            </div>
            <Badge tone="blue">{t(`subscriptions.status.${upcoming.status}`)}</Badge>
          </div>
          <p className="mt-1.5 text-xs text-ink-500">
            {upcoming.startDate ? `${t('portal.startsOn')}: ${fmtDate(upcoming.startDate)}` : t('portal.startsFirstVisit')}
            {upcoming.endDate ? ` · ${t('portal.validUntil')}: ${fmtDate(upcoming.endDate)}` : ''}
          </p>
        </Card>
      )}

      {/* Keyingi dars */}
      {nextSession && (
        <Card className="overflow-hidden">
          <CardHeader
            title={t('portal.nextSession')}
            action={
              <Link to="/my/schedule" className="text-xs font-medium text-brand-600 hover:underline">
                {t('portal.nav.schedule')}
              </Link>
            }
          />
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <span className="text-3xs font-bold uppercase leading-none">{fmtDate(nextSession.session.sessionDate).slice(0, 5)}</span>
              <span className="tabular text-xs font-bold leading-tight">{nextSession.session.startTime}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-2sm font-semibold text-ink-900">{nextSession.session.title}</p>
              <p className="truncate text-2xs text-ink-500">
                {nextSession.trainerName} · {nextSession.session.durationMin} {t('portal.min')}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Tez havolalar */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { to: '/my/subscription', icon: 'tag', label: t('portal.nav.subscription') },
          { to: '/my/payments', icon: 'money', label: t('portal.nav.payments') },
          { to: '/my/tariffs', icon: 'receipt', label: t('portal.nav.tariffs') },
          { to: '/my/profile', icon: 'users', label: t('portal.nav.profile') },
        ].map((q) => (
          <Link
            key={q.to}
            to={q.to}
            className="flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-2sm font-medium text-ink-700 shadow-card transition hover:border-brand-300 hover:text-brand-700"
          >
            <Icon name={q.icon} className="h-4 w-4 text-ink-400" />
            <span className="truncate">{q.label}</span>
          </Link>
        ))}
      </div>

      <p className="pb-2 text-center text-2xs text-ink-400">
        {t('portal.memberSince')}: {fmtDate(member.createdAt)}
        {' · '}
        <span className="tabular">{fmtTime(new Date().toISOString())}</span>
      </p>
    </div>
  )
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="rounded-control border-2 border-ink-200 bg-white px-3 py-2">
      <p className="truncate text-3xs font-extrabold uppercase tracking-[0.1em] text-ink-400">{label}</p>
      <p className={cn('stat-number mt-1 truncate text-[17px]', danger ? 'text-danger-600' : 'text-ink-900')}>
        {value}
      </p>
    </div>
  )
}

function MiniCard({
  icon,
  label,
  value,
  tone,
  to,
  small,
}: {
  icon: string
  label: string
  value: string
  tone: 'default' | 'brand' | 'green'
  to: string
  small?: boolean
}) {
  const tones = {
    default: 'bg-ink-100 text-ink-500',
    brand: 'bg-brand-100 text-brand-900',
    green: 'bg-success-50 text-success-600',
  }
  return (
    <Link
      to={to}
      className="group relative overflow-hidden rounded-card border border-ink-200 bg-white p-3.5 transition-all hover:border-ink-900 hover:shadow-card-hover"
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-x-0 top-0 h-[3px]',
          tone === 'brand' ? 'bg-brand-400' : tone === 'green' ? 'bg-success-500' : 'bg-ink-300',
        )}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="text-3xs font-extrabold uppercase tracking-[0.1em] text-ink-400">{label}</p>
        <span className={cn('flex h-6 w-6 items-center justify-center rounded-[4px]', tones[tone])}>
          <Icon name={icon} className="h-3.5 w-3.5" />
        </span>
      </div>
      <p
        className={cn(
          'mt-1.5 truncate font-bold text-ink-900',
          small ? 'text-2sm tabular' : 'stat-number text-[20px] leading-none',
        )}
      >
        {value}
      </p>
    </Link>
  )

}




