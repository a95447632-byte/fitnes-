import { useTranslation } from 'react-i18next'
import { Badge, Card, CardHeader, Empty } from '@/shared/ui'
import { fmtDate, fmtTime } from '@/shared/lib/date'
import type { CheckIn } from '@/shared/types'

/** A'zo kartochkasidagi "Tashriflar" tabi */
export default function MemberVisitsTab({ visits }: { visits: CheckIn[] | undefined }) {
  const { t } = useTranslation()
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('members.card.visits')} />
      {!visits?.length ? (
        <Empty title={t('members.card.noVisits')} icon="clock" />
      ) : (
        <ul className="divide-y divide-ink-100">
          {visits.map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-24 shrink-0 text-2sm text-ink-700">{fmtDate(v.checkedInAt)}</span>
              <span className="tabular text-2sm text-ink-500">
                {fmtTime(v.checkedInAt)} {v.checkedOutAt ? `→ ${fmtTime(v.checkedOutAt)}` : ''}
              </span>
              {v.overrideReason && <Badge tone="yellow">override</Badge>}
              {v.isCancelled && <Badge tone="gray">{t('checkin.cancelled')}</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
