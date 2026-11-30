import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery } from '@tanstack/react-query'
import { subscriptionsApi, settingsApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Button, Field, Icon, Input, Modal, Textarea } from '@/shared/ui'
import { addDays, fmtDate, today } from '@/shared/lib/date'
import type { Subscription } from '@/shared/types'

/** Abonementni muzlatish — limitlar sozlamalardan olinadi */
export default function FreezeModal({
  open,
  onClose,
  sub,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  sub: Subscription
  onSaved: (days: number) => void
}) {
  const user = useAuthStore((s) => s.user)!
  const { t } = useTranslation()
  const { data: cfg } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })
  const minDays = cfg?.freezeMinDays ?? 3
  const maxDays = cfg?.freezeMaxDays ?? 30
  const totalDays = cfg?.freezeTotalDays ?? 60
  const [startDate, setStartDate] = useState(today())
  const [days, setDays] = useState(minDays)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () => subscriptionsApi.freeze({ subscriptionId: sub.id, startDate, days, reason }, user),
    onSuccess: () => {
      onSaved(days)
      onClose()
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t('common.error')),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('subscriptions.freezeTitle')}
      subtitle={sub.tariffName}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => {
              if (days < minDays || days > maxDays) {
                return setError(t('subscriptions.freezeLimit', { min: minDays, max: maxDays, total: totalDays }))
              }
              if (!reason.trim()) return setError(t('common.required'))
              mutation.mutate()
            }}
            loading={mutation.isPending}
            icon={<Icon name="snow" className="h-4 w-4" />}
          >
            {t('common.confirm')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <div className="rounded-control bg-info-50 px-3 py-2 text-2xs text-info-800 ring-1 ring-inset ring-info-200/60">
          {t('subscriptions.freezeLimit', { min: minDays, max: maxDays, total: totalDays })}
        </div>
        <Field label={t('subscriptions.freezeFrom')}>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label={t('subscriptions.freezeDays')}>
          <Input type="number" min={minDays} max={maxDays} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </Field>
        <Field label={t('subscriptions.freezeReason')} required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
        </Field>
        <p className="text-2xs text-ink-400">
          {t('checkin.expires')}: {fmtDate(sub.endDate)} → {sub.endDate ? fmtDate(addDays(sub.endDate, days)) : '—'}
        </p>
        {error && <p className="text-xs text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}

/** Muzlatilgan abonementni muddatidan oldin faollashtirish tugmasi */
export function UnfreezeButton({ subscriptionId, onDone }: { subscriptionId: string; onDone: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const pushToast = useUiStore((s) => s.pushToast)
  const mutation = useMutation({
    mutationFn: () => subscriptionsApi.unfreeze(subscriptionId, user),
    onSuccess: () => {
      onDone()
      pushToast('success', t('subscriptions.unfreezeDone'))
    },
    onError: (e) => pushToast('error', e instanceof ApiError ? e.message : t('common.error')),
  })
  return (
    <Button
      size="sm"
      variant="outline"
      className="border-info-200 text-info-700 hover:bg-info-50"
      onClick={() => mutation.mutate()}
      loading={mutation.isPending}
      icon={<Icon name="snow" className="h-4 w-4" />}
    >
      {t('subscriptions.unfreeze')}
    </Button>
  )
}
