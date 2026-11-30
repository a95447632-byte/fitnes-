import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { useAuthStore } from '@/store/auth'
import { Badge, Card, Empty, Icon, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'

export default function PortalPaymentsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!

  const { data, isLoading } = useQuery({
    queryKey: ['portal', 'payments', user.memberId],
    queryFn: () => portalApi.payments(user),
  })

  const totalPaid = (data ?? []).filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)

  if (isLoading) return <div className="mx-auto max-w-3xl"><Skeleton className="h-64 w-full" /></div>

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('portal.payments')} subtitle={`${t('portal.totalPaid')}: ${formatMoney(totalPaid)}`} />

      {!data?.length ? (
        <Card>
          <Empty title={t('portal.noPayments')} icon="money" />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {data.map((p) => (
              <li key={p.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="tabular text-sm font-bold text-ink-900">{formatMoney(p.amount)}</p>
                    <p className="text-2xs text-ink-500">{fmtDateTime(p.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        p.status === 'paid' ? 'green' : p.status === 'refunded' ? 'blue' : p.status === 'voided' ? 'red' : 'yellow'
                      }
                    >
                      {t(
                        `cashbox.status${
                          p.status === 'paid'
                            ? 'Paid'
                            : p.status === 'refunded'
                              ? 'Refunded'
                              : p.status === 'voided'
                                ? 'Voided'
                                : 'Pending'
                        }`,
                      )}
                    </Badge>
                    {p.status === 'paid' && (
                      <Link
                        to={`/print/receipt/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 transition hover:bg-ink-50"
                      >
                        <Icon name="receipt" className="h-3 w-3" />
                        {t('portal.receipt')}
                      </Link>
                    )}
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-2xs text-ink-500">
                  <span>
                    {t('receipt.method')}:{' '}
                    {p.splits.map((s) => `${t(`cashbox.methods.${s.method}`)} ${formatMoney(s.amount, { withCurrency: false })}`).join(' + ')}
                  </span>
                  <span className="font-mono">№ {p.number}</span>
                  {p.reason && <span className="text-warning-600">{p.reason}</span>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-3 flex items-start gap-2 rounded-xl bg-info-50 px-3.5 py-2.5 text-xs text-info-800 ring-1 ring-info-100">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('portal.paymentsHint')}</span>
      </div>
    </div>
  )
}
