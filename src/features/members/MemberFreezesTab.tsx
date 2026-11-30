import { useTranslation } from 'react-i18next'
import { Badge, Card, CardHeader, Empty } from '@/shared/ui'
import { fmtDate } from '@/shared/lib/date'
import type { Freeze } from '@/shared/types'

/** A'zo kartochkasidagi "Muzlatishlar" tabi */
export default function MemberFreezesTab({ freezes }: { freezes: Freeze[] | undefined }) {
  const { t } = useTranslation()
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('members.card.freezes')} />
      {!freezes?.length ? (
        <Empty title={t('members.card.noFreezes')} icon="snow" />
      ) : (
        <ul className="divide-y divide-ink-100">
          {freezes.map((f) => (
            <li key={f.id} className="px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-2sm font-semibold text-ink-800">
                  {fmtDate(f.startDate)} — {fmtDate(f.endDate)}
                </span>
                <Badge tone="blue">
                  {f.days} {t('common.days')}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-ink-500">{f.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
