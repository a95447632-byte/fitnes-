import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { useAuthStore } from '@/store/auth'
import { Badge, Card, CardHeader, Empty, Icon, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { daysBetween, fmtDate, formatMoney, today } from '@/shared/lib/date'

export default function PortalSubscriptionPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!

  const { data: subs, isLoading } = useQuery({
    queryKey: ['portal', 'subscriptions', user.memberId],
    queryFn: () => portalApi.subscriptions(user),
  })
  const { data: freezes } = useQuery({
    queryKey: ['portal', 'freezes', user.memberId],
    queryFn: () => portalApi.freezes(user),
  })

  if (isLoading) return <div className="mx-auto max-w-3xl"><Skeleton className="h-64 w-full" /></div>

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('portal.subscriptions')} subtitle={t('portal.subtitle')} />

      {!subs?.length ? (
        <Card>
          <Empty title={t('portal.noSubscriptions')} hint={t('portal.noActiveHint')} icon="tag" />
          <div className="flex justify-center pb-4">
            <Link to="/my/tariffs" className="text-2sm font-medium text-brand-600 hover:underline">
              {t('portal.tariffsTitle')} →
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {subs.map((s) => {
            const left = s.endDate ? daysBetween(today(), s.endDate) : null
            const isActive = s.status === 'active'
            return (
              <Card key={s.id} className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-2 p-4 pb-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-ink-900">{s.tariffName}</p>
                    <p className="text-2xs text-ink-500">
                      {s.startDate ? fmtDate(s.startDate) : t('portal.startsFirstVisit')} — {fmtDate(s.endDate)}
                    </p>
                  </div>
                  <Badge
                    tone={
                      isActive ? (s.isExpiring ? 'yellow' : 'green') : s.status === 'frozen' ? 'blue' : 'gray'
                    }
                  >
                    {t(`subscriptions.status.${s.status}`)}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-ink-100 px-4 py-2.5 sm:grid-cols-4">
                  <Cell label={t('portal.daysLeft')} value={left !== null ? String(Math.max(0, left)) : '—'} />
                  <Cell
                    label={t('portal.visitsLeft')}
                    value={s.remainingVisits === null ? '∞' : String(s.remainingVisits)}
                  />
                  <Cell label={t('receipt.total')} value={formatMoney(s.totalPrice, { withCurrency: false })} />
                  <Cell
                    label={t('subscriptions.debt')}
                    value={s.debtAmount > 0 ? formatMoney(s.debtAmount, { withCurrency: false }) : '0'}
                    danger={s.debtAmount > 0}
                  />
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-ink-100 bg-ink-50/60 px-4 py-2 text-2xs text-ink-500">
                  <span>
                    {t('receipt.paid')}: {formatMoney(s.paidAmount, { withCurrency: false })}
                  </span>
                  {s.discountAmount > 0 && (
                    <span className="text-warning-600">
                      {t('receipt.discount')}: −{formatMoney(s.discountAmount, { withCurrency: false })}
                    </span>
                  )}
                  {s.awaitingDiscountApproval && <span className="text-warning-600">{t('subscriptions.discountAwaitApproval')}</span>}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {!!freezes?.length && (
        <Card className="mt-3 overflow-hidden">
          <CardHeader title={t('portal.freezes')} />
          <ul className="divide-y divide-ink-100">
            {freezes.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-2sm font-medium text-ink-800">
                    {fmtDate(f.startDate)} — {fmtDate(f.endDate)}
                  </p>
                  <p className="truncate text-2xs text-ink-500">{f.reason}</p>
                </div>
                <Badge tone="blue">{f.days} {t('common.days')}</Badge>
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

function Cell({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div>
      <p className="truncate text-3xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
      <p className={cn('tabular mt-0.5 truncate text-2sm font-bold', danger ? 'text-danger-600' : 'text-ink-800')}>
        {value}
      </p>
    </div>
  )
}
