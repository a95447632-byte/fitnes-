import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { useAuthStore } from '@/store/auth'
import { Badge, Card, Empty, Icon, Skeleton, Tabs } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { d, fmtDate, fmtTime } from '@/shared/lib/date'

export default function PortalVisitsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [filter, setFilter] = useState<'all' | 'thisMonth'>('thisMonth')

  const { data, isLoading } = useQuery({
    queryKey: ['portal', 'visits', user.memberId],
    queryFn: () => portalApi.visits(user),
  })

  const rows = useMemo(() => {
    const list = (data ?? []).filter((c) => !c.isCancelled)
    if (filter === 'all') return list
    const month = d(new Date().toISOString()).format('YYYY-MM')
    return list.filter((c) => d(c.checkedInAt).format('YYYY-MM') === month)
  }, [data, filter])

  const thisMonthCount = useMemo(() => {
    const month = d(new Date().toISOString()).format('YYYY-MM')
    return (data ?? []).filter((c) => !c.isCancelled && d(c.checkedInAt).format('YYYY-MM') === month).length
  }, [data])

  if (isLoading) return <div className="mx-auto max-w-3xl"><Skeleton className="h-64 w-full" /></div>

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={t('portal.visits')}
        subtitle={`${t('portal.totalVisits')}: ${(data ?? []).filter((c) => !c.isCancelled).length}`}
      />

      <Tabs
        className="mb-3"
        value={filter}
        onChange={setFilter}
        tabs={[
          { value: 'thisMonth', label: t('portal.visitsThisMonth'), count: thisMonthCount },
          { value: 'all', label: t('common.all'), count: (data ?? []).filter((c) => !c.isCancelled).length },
        ]}
      />

      {!rows.length ? (
        <Card>
          <Empty title={t('portal.noVisits')} icon="clock" />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {rows.map((v) => {
              const stillIn = !v.checkedOutAt
              return (
                <li key={v.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl',
                      stillIn ? 'bg-success-50 text-success-600' : 'bg-ink-100 text-ink-500',
                    )}
                  >
                    <Icon name={stillIn ? 'check' : 'clock'} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-2sm font-semibold text-ink-800">{fmtDate(v.checkedInAt)}</p>
                    <p className="tabular text-2xs text-ink-500">
                      {fmtTime(v.checkedInAt)}
                      {v.checkedOutAt ? ` → ${fmtTime(v.checkedOutAt)}` : ` · ${t('portal.inGym')}`}
                    </p>
                  </div>
                  {stillIn && <Badge tone="green">{t('checkin.inGym')}</Badge>}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
