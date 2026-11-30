import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { ApiError } from '@/api/errors'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, Empty, Field, Icon, Input, Modal, Select, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { formatMoney } from '@/shared/lib/date'
import type { TariffPlan } from '@/shared/types'

export default function PortalTariffsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)!
  const pushToast = useUiStore((s) => s.pushToast)

  const [selected, setSelected] = useState<TariffPlan | null>(null)
  const [step, setStep] = useState<'confirm' | 'form'>('confirm')
  const [startMode, setStartMode] = useState<'today' | 'first_visit'>('today')
  const [phone, setPhone] = useState(user.phone ?? '')
  const [note, setNote] = useState('')

  const { data, isLoading } = useQuery({ queryKey: ['portal', 'tariffs'], queryFn: () => portalApi.tariffs() })

  const request = useMutation({
    mutationFn: () =>
      portalApi.requestTariff(user, {
        tariffId: selected!.id,
        startMode,
        phone: phone.trim() || undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['portal'] })
      pushToast('success', t('portal.requestSent'))
      setSelected(null)
      navigate('/my')
    },
    onError: (e) => {
      pushToast('error', e instanceof ApiError ? e.message : t('common.error'))
    },
  })

  const openTariff = (tf: TariffPlan) => {
    setSelected(tf)
    setStep('confirm')
    setStartMode('today')
    setPhone(user.phone ?? '')
    setNote('')
  }

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t('portal.tariffsTitle')} subtitle={t('portal.tariffsSubtitle')} />

      {!data?.length ? (
        <Card>
          <Empty title={t('common.empty')} icon="tag" />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => openTariff(tf)}
              className="group text-left focus:outline-none"
            >
              <Card className="flex h-full flex-col p-4 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-brand-400 group-hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display truncate text-base font-bold text-ink-900 group-hover:text-brand-700">
                      {tf.name}
                    </h3>
                    <p className="mt-0.5 text-2xs text-ink-500">
                      {tf.type === 'days'
                        ? t('tariffs.typeDays')
                        : tf.type === 'visits'
                          ? t('tariffs.typeVisits')
                          : t('tariffs.typeCombined')}
                    </p>
                  </div>
                  <span className="rounded-xl bg-brand-50 p-2 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                    <Icon name="tag" className="h-4 w-4" />
                  </span>
                </div>

                <p className="tabular mt-3 text-2xl font-extrabold tracking-tight text-brand-700">
                  {formatMoney(tf.price, { withCurrency: false })}
                  <span className="ml-1 text-xs font-medium text-ink-400">{t('common.currency')}</span>
                </p>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-2xs">
                  <div>
                    <dt className="text-ink-400">{t('tariffs.durationDays')}</dt>
                    <dd className="font-semibold text-ink-800">
                      {tf.durationDays ?? t('tariffs.unlimited')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-400">{t('tariffs.visitsLimit')}</dt>
                    <dd className="font-semibold text-ink-800">
                      {tf.visitsLimit ?? t('tariffs.unlimited')}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-ink-400">{t('portal.allowedTime')}</dt>
                    <dd className="font-semibold text-ink-800">
                      {tf.allowedFrom && tf.allowedTo ? `${tf.allowedFrom} — ${tf.allowedTo}` : t('tariffs.unlimited')}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-brand-50/80 px-3 py-2 text-xs font-semibold text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                  <span>{t('portal.requestTariff')}</span>
                  <Icon name="arrowRight" className="h-4 w-4" />
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-start gap-2 rounded-xl bg-warning-50 px-3.5 py-2.5 text-xs text-warning-800 ring-1 ring-warning-200/70">
        <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('portal.tariffsHint')}</span>
      </div>

      <div className="mt-3">
        <Badge tone="gray">{t('receipt.notFiscal')}</Badge>
      </div>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={step === 'confirm' ? t('portal.requestConfirmTitle') : t('portal.requestFormTitle', { name: selected?.name ?? '' })}
        size="sm"
        footer={
          step === 'confirm' ? (
            <>
              <Button variant="outline" onClick={() => setSelected(null)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => setStep('form')} icon={<Icon name="check" className="h-4 w-4" />}>
                {t('common.next')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep('confirm')}>
                {t('common.back')}
              </Button>
              <Button
                loading={request.isPending}
                onClick={() => request.mutate()}
                icon={<Icon name="check" className="h-4 w-4" />}
              >
                {t('portal.sendRequest')}
              </Button>
            </>
          )
        }
      >
        {selected && step === 'confirm' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
              <p className="font-display text-base font-bold text-ink-900">{selected.name}</p>
              <p className="tabular mt-1 text-xl font-extrabold text-brand-700">{formatMoney(selected.price)}</p>
              <p className="mt-1 text-xs text-ink-500">
                {selected.durationDays ? `${selected.durationDays} ${t('common.days')}` : t('tariffs.unlimited')} ·{' '}
                {selected.visitsLimit ? `${selected.visitsLimit} ${t('common.visits')}` : t('tariffs.unlimited')}
              </p>
            </div>
            <p className="text-sm text-ink-600">{t('portal.requestConfirmHint')}</p>
          </div>
        )}

        {selected && step === 'form' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-600">
              {t('portal.selectedTariff')}: <span className="font-bold text-ink-900">{selected.name}</span> —{' '}
              <span className="font-bold text-brand-700">{formatMoney(selected.price)}</span>
            </div>
            <Field label={t('common.phone')} hint="+998XXXXXXXXX">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" />
            </Field>
            <Field label={t('subscriptions.startFrom')}>
              <Select value={startMode} onChange={(e) => setStartMode(e.target.value as 'today' | 'first_visit')}>
                <option value="today">{t('subscriptions.startToday')}</option>
                <option value="first_visit">{t('subscriptions.startFirstVisit')}</option>
              </Select>
            </Field>
            <Field label={t('common.comment')}>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('common.optional')}
              />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
