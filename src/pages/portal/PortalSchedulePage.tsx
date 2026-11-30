import { useTranslation } from 'react-i18next'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { Badge, Card, CardHeader, Empty, Icon, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { fmtDate, fmtWeekday } from '@/shared/lib/date'

const MONTHS_UZ = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']

export default function PortalSchedulePage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as 'uz' | 'ru'

  const { data, isLoading } = useQuery({ queryKey: ['portal', 'schedule'], queryFn: () => portalApi.schedule() })
  const { data: trainers } = useQuery({ queryKey: ['portal', 'trainers'], queryFn: () => portalApi.trainers() })

  const grouped = useMemo(() => {
    const map = new Map<string, typeof data>()
    for (const row of data ?? []) {
      const key = row.session.sessionDate
      const arr = map.get(key) ?? []
      arr.push(row)
      map.set(key, arr)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [data])

  if (isLoading) return <div className="mx-auto max-w-4xl"><Skeleton className="h-64 w-full" /></div>

  const monthName = (iso: string) => {
    const m = Number(iso.slice(5, 7)) - 1
    return lang === 'ru' ? MONTHS_RU[m] : MONTHS_UZ[m]
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t('portal.scheduleTitle')} subtitle={t('portal.scheduleHint')} />

      {!grouped.length ? (
        <Card>
          <Empty title={t('portal.noUpcomingSession')} icon="calendar" />
        </Card>
      ) : (
        <div className="space-y-3">
          {grouped.map(([date, rows]) => (
            <Card key={date} className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-ink-100 bg-ink-50/60 px-4 py-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-2sm font-bold text-ink-900">{fmtDate(date)}</span>
                  <span className="text-2xs font-medium uppercase tracking-wide text-ink-400">
                    {fmtWeekday(date, lang)}
                  </span>
                </div>
                <span className="text-2xs text-ink-400">
                  {monthName(date)} · {rows?.length ?? 0} {t('schedule.sessions').toLowerCase()}
                </span>
              </div>
              <ul className="divide-y divide-ink-100">
                {(rows ?? []).map(({ session, trainerName }) => (
                  <li key={session.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <span className="tabular text-2xs font-bold leading-none">{session.startTime}</span>
                      <span className="text-3xs leading-tight text-brand-500">{session.durationMin}′</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-2sm font-semibold text-ink-900">{session.title}</p>
                      <p className="truncate text-2xs text-ink-500">{trainerName}</p>
                    </div>
                    <Badge tone={session.status === 'completed' ? 'green' : 'blue'}>
                      {t(`schedule.status.${session.status}`)}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {!!trainers?.length && (
        <Card className="mt-3 overflow-hidden">
          <CardHeader title={t('portal.trainersTitle')} />
          <ul className="divide-y divide-ink-100">
            {trainers.map((tr) => (
              <li key={tr.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-3xs font-bold text-brand-700">
                  {tr.fullName.split(' ').slice(0, 2).map((p) => p[0]).join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-2sm font-semibold text-ink-800">{tr.fullName}</p>
                  <p className="truncate text-2xs text-ink-500">{tr.specialty}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-3 flex items-start gap-2 rounded-xl bg-info-50 px-3.5 py-2.5 text-xs text-info-800 ring-1 ring-info-100">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('portal.buyHint')}</span>
      </div>
    </div>
  )
}
