import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Card, CardHeader, Empty } from '@/shared/ui'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'
import type { Payment } from '@/shared/types'

/** A'zo kartochkasidagi "To'lovlar" tabi */
export default function MemberPaymentsTab({
  payments,
}: {
  memberId: string
  payments: Payment[] | undefined
}) {
  const { t } = useTranslation()
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('members.card.payments')} />
      {!payments?.length ? (
        <Empty title={t('members.card.noPayments')} icon="money" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink-100 bg-ink-50/70 text-3xs uppercase tracking-wider text-ink-500">
                <th className="px-4 py-2.5 font-semibold">№</th>
                <th className="px-3 py-2.5 font-semibold">{t('common.date')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('common.amount')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('receipt.method')}</th>
                <th className="px-3 py-2.5 font-semibold">{t('common.status')}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {payments.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-brand-50/40">
                  <td className="px-4 py-2.5 font-mono text-xs text-ink-500">{p.number}</td>
                  <td className="px-3 py-2.5 text-2sm text-ink-700">{fmtDateTime(p.createdAt)}</td>
                  <td className="tabular px-3 py-2.5 font-semibold text-ink-900">{formatMoney(p.amount)}</td>
                  <td className="px-3 py-2.5 text-2sm text-ink-600">
                    {p.splits
                      .map((s) => `${t(`cashbox.methods.${s.method}`)} ${formatMoney(s.amount, { withCurrency: false })}`)
                      .join(' + ')}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge
                      tone={p.status === 'paid' ? 'green' : p.status === 'refunded' ? 'blue' : p.status === 'voided' ? 'red' : 'yellow'}
                    >
                      {t(`cashbox.status${p.status === 'paid' ? 'Paid' : p.status === 'refunded' ? 'Refunded' : p.status === 'voided' ? 'Voided' : 'Pending'}`)}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      to={`/print/receipt/${p.id}`}
                      target="_blank"
                      className="text-xs font-medium text-brand-600 hover:underline"
                    >
                      {t('cashbox.printReceipt')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
