import { useTranslation } from 'react-i18next'
import { Badge } from '@/shared/ui'
import { debt as calcDebt } from '@/api/domain'
import { fmtDate, formatMoney } from '@/shared/lib/date'
import type { Subscription } from '@/shared/types'

/** A'zo kartochkasidagi abonement qatori */
export default function SubRow({ sub }: { sub: Subscription }) {
  const { t } = useTranslation()
  const dbt = calcDebt(sub)
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-2sm font-semibold text-ink-900">{sub.tariffName}</p>
          <p className="text-2xs text-ink-500">
            {fmtDate(sub.startDate)} — {fmtDate(sub.endDate)}
            {sub.remainingVisits !== null ? ` · ${sub.remainingVisits} ${t('common.visits')}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {sub.awaitingDiscountApproval && <Badge tone="yellow">{t('approvals.discount')} →</Badge>}
          <Badge tone={sub.status === 'active' ? 'green' : sub.status === 'frozen' ? 'blue' : 'gray'}>
            {t(`subscriptions.status.${sub.status}`)}
          </Badge>
          <span className="tabular text-2sm font-semibold text-ink-900">{formatMoney(sub.totalPrice)}</span>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-ink-500">
        <span>
          {t('subscriptions.price')}: {formatMoney(sub.priceSnapshot, { withCurrency: false })}
        </span>
        {sub.discountAmount > 0 && (
          <span className="text-warning-600">
            {t('subscriptions.discount')}: {sub.discountPercent}% /{' '}
            {formatMoney(sub.discountAmount, { withCurrency: false })}
          </span>
        )}
        <span>
          {t('receipt.paid')}: {formatMoney(sub.paidAmount, { withCurrency: false })}
        </span>
        {dbt > 0 && (
          <span className="font-semibold text-danger-600">
            {t('subscriptions.debt')}: {formatMoney(dbt, { withCurrency: false })}
            {sub.debtDueDate ? ` (${fmtDate(sub.debtDueDate)})` : ''}
          </span>
        )}
      </div>
    </li>
  )
}
