import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { trainerClientsApi } from '@/api/shop'
import type { TrainerClient } from '@/api/shop'
import { useAuthStore } from '@/store/auth'
import { Badge, Button, Card, Empty, Icon, Input, Skeleton, Tabs, Modal } from '@/shared/ui'
import { MemberAvatar, PageHeader, StatCard } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { fmtDate, fmtDateTime, formatMoney } from '@/shared/lib/date'

type Filter = 'all' | 'active' | 'expiring' | 'expired'

export default function TrainerClientsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [detail, setDetail] = useState<TrainerClient | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['trainer', 'clients', user.trainerId],
    queryFn: () => trainerClientsApi.mine(user),
    enabled: !!user.trainerId,
  })

  const counts = useMemo(() => {
    const list = data ?? []
    return {
      all: list.length,
      active: list.filter((c) => c.status === 'active' || c.status === 'debtor').length,
      expiring: list.filter((c) => c.status === 'expiring').length,
      expired: list.filter((c) => c.status === 'expired' || c.status === 'no_sub').length,
    }
  }, [data])

  const rows = useMemo(() => {
    let list = data ?? []
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (c) => c.member.fullName.toLowerCase().includes(q) || c.member.phone.includes(q),
      )
    }
    if (filter === 'active') list = list.filter((c) => c.status === 'active' || c.status === 'debtor')
    if (filter === 'expiring') list = list.filter((c) => c.status === 'expiring')
    if (filter === 'expired') list = list.filter((c) => c.status === 'expired' || c.status === 'no_sub')
    return list
  }, [data, query, filter])

  const totalVisits = (data ?? []).reduce((s, c) => s + c.visitsThisMonth, 0)

  const statusTone = (s: TrainerClient['status']) =>
    s === 'active' ? 'green' : s === 'expiring' ? 'yellow' : s === 'debtor' ? 'red' : s === 'frozen' ? 'blue' : 'gray'

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={t('navGroup.daily')}
        icon={<Icon name="users" className="h-5 w-5" />}
title={t('trainerClients.title')}
        subtitle={t('trainerClients.subtitle')}
      />

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('trainerClients.myClients')} value={String(counts.all)} tone="brand" icon={<Icon name="users" className="h-4 w-4" />} />
        <StatCard label={t('trainerClients.active')} value={String(counts.active)} tone="green" icon={<Icon name="check" className="h-4 w-4" />} />
        <StatCard label={t('trainerClients.expiring')} value={String(counts.expiring)} tone="amber" icon={<Icon name="clock" className="h-4 w-4" />} />
        <StatCard label={t('trainerClients.visitsMonth')} value={String(totalVisits)} icon={<Icon name="scan" className="h-4 w-4" />} />
      </div>

      <Card className="mb-3 p-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('trainerClients.searchPlaceholder')}
            className="pl-9"
          />
        </div>
        <Tabs
          className="mt-2.5"
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'all', label: t('common.all'), count: counts.all },
            { value: 'active', label: t('members.statusActive'), count: counts.active },
            { value: 'expiring', label: t('members.statusExpiring'), count: counts.expiring },
            { value: 'expired', label: t('members.statusExpired'), count: counts.expired },
          ]}
        />
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !rows.length ? (
          <Empty
            title={t('trainerClients.empty')}
            hint={t('trainerClients.emptyHint')}
            icon="users"
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((c) => (
              <li key={c.member.id}>
                <button
                  onClick={() => setDetail(c)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-brand-50/40"
                >
                  <MemberAvatar name={c.member.fullName} photoUrl={c.member.photoUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-2sm font-semibold text-ink-900">{c.member.fullName}</p>
                    <p className="tabular truncate text-2xs text-ink-500">
                      {c.member.phone}
                      {c.tariffName ? ` · ${c.tariffName}` : ''}
                    </p>
                  </div>

                  <div className="hidden text-right text-2xs text-ink-500 sm:block">
                    <p className="tabular font-semibold text-ink-800">
                      {c.daysLeft !== null ? `${Math.max(0, c.daysLeft)} ${t('common.days')}` : '—'}
                    </p>
                    <p>
                      {c.visitsThisMonth} {t('trainerClients.visitsShort')}
                    </p>
                  </div>

                  <Badge tone={statusTone(c.status)}>
                    {t(`trainerClients.status.${c.status}`)}
                  </Badge>
                  <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-ink-300" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Mijoz tafsiloti */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.member.fullName ?? ''}
        subtitle={detail?.member.phone}
        size="md"
        footer={
          <Button variant="ghost" onClick={() => setDetail(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {detail && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <MemberAvatar name={detail.member.fullName} photoUrl={detail.member.photoUrl} size={52} />
              <div className="min-w-0">
                <Badge tone={statusTone(detail.status)}>{t(`trainerClients.status.${detail.status}`)}</Badge>
                <p className="mt-1 text-2xs text-ink-500">
                  {detail.tariffName ?? t('members.statusNoSub')}
                  {detail.subscription?.endDate ? ` · ${fmtDate(detail.subscription.endDate)}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Info label={t('trainerClients.daysLeft')} value={detail.daysLeft !== null ? String(Math.max(0, detail.daysLeft)) : '—'} />
              <Info label={t('trainerClients.visitsLeft')} value={detail.visitsLeft === null ? '∞' : String(detail.visitsLeft)} />
              <Info label={t('trainerClients.visitsMonth')} value={String(detail.visitsThisMonth)} />
              <Info label={t('trainerClients.lastVisit')} value={detail.lastVisit ? fmtDateTime(detail.lastVisit) : t('trainerClients.never')} small />
              <Info label={t('trainerClients.myClasses')} value={String(detail.sessionsWithTrainer)} />
              <Info label={t('trainerClients.attendance')} value={String(detail.attendance)} />
            </div>

            {detail.debt > 0 && (
              <div className="flex items-center gap-2 rounded-xl bg-danger-50 px-3 py-2 text-xs text-danger-700 ring-1 ring-danger-100">
                <Icon name="money" className="h-4 w-4 shrink-0" />
                {t('checkin.debt')}: <b>{formatMoney(detail.debt)}</b>
              </div>
            )}

            <p className="rounded-xl bg-ink-50 px-3 py-2 text-2xs text-ink-500">
              {t('trainerClients.readOnlyNote')}
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}

function Info({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className={cn('rounded-xl bg-ink-50 px-3 py-2', small && 'col-span-2')}>
      <p className="text-3xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
      <p className="tabular mt-0.5 truncate text-2sm font-bold text-ink-800">{value}</p>
    </div>
  )
}
