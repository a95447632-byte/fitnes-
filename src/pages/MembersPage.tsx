import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { membersApi } from '@/api/client'
import { memberTrainerApi } from '@/api/shop'
import { Badge, Button, Card, Empty, Icon, Input, Skeleton, Tabs } from '@/shared/ui'
import { MemberAvatar, PageHeader } from '@/shared/ui/PageHeader'
import CreateMemberModal from '@/features/members/CreateMemberModal'
import { exportMembers, statusKey } from '@/features/members/memberExport'
import { fmtDate, formatMoney } from '@/shared/lib/date'
import { useUiStore } from '@/store/ui'
import { useAuthStore } from '@/store/auth'

const PAGE_SIZE = 50

type FilterKey = 'all' | 'active' | 'expiring' | 'debtor' | 'expired' | 'no_sub'

const statusTone: Record<string, 'green' | 'yellow' | 'red' | 'gray' | 'blue'> = {
  active: 'green',
  expiring: 'yellow',
  debtor: 'red',
  expired: 'gray',
  no_sub: 'gray',
  frozen: 'blue',
  pending: 'yellow',
  exhausted: 'gray',
  cancelled: 'gray',
}

export default function MembersPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [page, setPage] = useState(0)

  const { data, isLoading } = useQuery({
    queryKey: ['members'],
    queryFn: () => membersApi.list(user),
  })
  const { data: trainers } = useQuery({
    queryKey: ['trainers', 'available'],
    queryFn: () => memberTrainerApi.availableTrainers(),
  })

  const counts = useMemo(() => {
    const items = data ?? []
    return {
      all: items.length,
      active: items.filter((i) => i.status === 'active').length,
      expiring: items.filter((i) => i.status === 'expiring').length,
      debtor: items.filter((i) => i.status === 'debtor').length,
      expired: items.filter((i) => i.status === 'expired').length,
      no_sub: items.filter((i) => i.status === 'no_sub').length,
    }
  }, [data])

  const filtered = useMemo(() => {
    let items = data ?? []
    const q = query.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    if (q) {
      items = items.filter(
        (i) =>
          i.member.fullName.toLowerCase().includes(q) ||
          (digits.length >= 3 && i.member.phone.includes(digits)) ||
          (!!i.member.cardUid && i.member.cardUid.toLowerCase().includes(q)),
      )
    }
    if (filter !== 'all') items = items.filter((i) => i.status === filter)
    return items
  }, [data, query, filter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const paged = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE),
    [filtered, safePage],
  )

  const changeFilter = (next: FilterKey) => {
    setFilter(next)
    setPage(0)
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={t('navGroup.daily')}
        icon={<Icon name="users" className="h-5 w-5" />}
        title={t('members.title')}
        subtitle={`${counts.all} ${t('common.rows')} · ${counts.active} ${t('members.statusActive').toLowerCase()}`}
        actions={
          <>
            <Button variant="outline" size="md" icon={<Icon name="download" className="h-4 w-4" />} onClick={() => exportMembers(filtered, t)}>
              {t('common.export')}
            </Button>
            <Button size="md" icon={<Icon name="plus" className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              {t('members.new')}
            </Button>
          </>
        }
      />

      <Card className="mb-3 p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('members.searchPlaceholder')}
              className="pl-10"
            />
          </div>
        </div>
        <Tabs
          className="mt-3"
          value={filter}
          onChange={changeFilter}
          tabs={[
            { value: 'all', label: t('common.all'), count: counts.all },
            { value: 'active', label: t('members.statusActive'), count: counts.active },
            { value: 'expiring', label: t('members.statusExpiring'), count: counts.expiring },
            { value: 'debtor', label: t('members.statusDebtor'), count: counts.debtor },
            { value: 'expired', label: t('members.statusExpired'), count: counts.expired },
            { value: 'no_sub', label: t('members.statusNoSub'), count: counts.no_sub },
          ]}
        />
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !filtered.length ? (
          <Empty title={t('common.empty')} icon="users" />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-ink-900 bg-ink-100 text-3xs uppercase tracking-[0.12em] text-ink-600">
                    <th className="px-4 py-2.5 font-extrabold">{t('members.col_fio')}</th>
                    <th className="px-3 py-2.5 font-extrabold">{t('members.col_tariff')}</th>
                    <th className="px-3 py-2.5 font-extrabold">{t('members.card.trainer')}</th>
                    <th className="px-3 py-2.5 font-extrabold">{t('members.col_until')}</th>
                    <th className="px-3 py-2.5 font-extrabold">{t('members.col_visits')}</th>
                    <th className="px-3 py-2.5 text-right font-extrabold">{t('members.col_debt')}</th>
                    <th className="px-3 py-2.5 font-extrabold">{t('members.col_status')}</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-200">
                  {paged.map((item) => (
                    <tr key={item.member.id} className="group table-row">
                      <td className="px-4 py-2.5">
                        <Link to={`/members/${item.member.id}`} className="flex items-center gap-2.5">
                          <span className="relative">
                            <MemberAvatar name={item.member.fullName} photoUrl={item.member.photoUrl} size={34} />
                            {item.status === 'active' && (
                              <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-400" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-ink-900 group-hover:underline">
                              {item.member.fullName}
                            </p>
                            <p className="tabular text-2xs text-ink-500">{item.member.phone}</p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-2sm text-ink-700">{item.tariffName ?? '—'}</td>
                      <td className="px-3 py-2.5 text-xs text-ink-600">
                        {(() => {
                          const tr = (trainers ?? []).find((x) => x.id === item.member.trainerId)
                          return tr ? (
                            <span className="inline-flex items-center gap-1">
                              <Icon name="dumbbell" className="h-3 w-3 text-ink-300" />
                              {tr.fullName}
                            </span>
                          ) : (
                            <span className="text-ink-300">—</span>
                          )
                        })()}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="tabular text-2sm text-ink-700">{fmtDate(item.endDate)}</span>
                        {item.daysLeft !== null && item.daysLeft >= 0 && item.daysLeft <= 5 && (
                          <span className="ml-1.5 text-2xs font-semibold text-warning-600">{item.daysLeft}d</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 tabular text-2sm text-ink-700">
                        {item.visitsLeft === null ? '∞' : item.visitsLeft}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {item.debt > 0 ? (
                          <span className="tabular text-2sm font-semibold text-danger-600">{formatMoney(item.debt, { withCurrency: false })}</span>
                        ) : (
                          <span className="text-2sm text-ink-300">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={statusTone[item.status] ?? 'gray'}>{t(`subscriptions.status.${statusKey(item.status)}`)}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link to={`/members/${item.member.id}`} className="text-xs font-medium text-brand-600 hover:underline">
                          {t('common.view')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-ink-100 md:hidden">
              {paged.map((item) => (
                <Link key={item.member.id} to={`/members/${item.member.id}`} className="flex items-center gap-3 px-3.5 py-3">
                  <MemberAvatar name={item.member.fullName} photoUrl={item.member.photoUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">{item.member.fullName}</p>
                    <p className="text-2xs text-ink-500">
                      {item.tariffName ?? t('members.statusNoSub')}
                      {item.endDate ? ` · ${fmtDate(item.endDate)}` : ''}
                    </p>
                    {(() => {
                      const tr = (trainers ?? []).find((x) => x.id === item.member.trainerId)
                      return tr ? <p className="truncate text-3xs text-ink-400">🏋 {tr.fullName}</p> : null
                    })()}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone={statusTone[item.status] ?? 'gray'}>{t(`subscriptions.status.${statusKey(item.status)}`)}</Badge>
                    {item.debt > 0 && <span className="text-2xs font-semibold text-danger-600">{formatMoney(item.debt, { withCurrency: false })}</span>}
                  </div>
                </Link>
              ))}
            </div>

            {pageCount > 1 && (
              <div className="flex items-center justify-between border-t border-ink-100 px-4 py-2.5 text-xs text-ink-500">
                <span>
                  {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} /{' '}
                  {filtered.length}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    icon={<Icon name="chevronLeft" className="h-3.5 w-3.5" />}
                  >
                    {t('common.back')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                    icon={<Icon name="chevronRight" className="h-3.5 w-3.5" />}
                  >
                    {t('common.next')}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <CreateMemberModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['members'] })
          pushToast('success', t('members.created'))
        }}
        onError={(msg) => pushToast('error', msg)}
      />
    </div>
  )
}



