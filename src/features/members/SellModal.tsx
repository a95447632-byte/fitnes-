import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery } from '@tanstack/react-query'
import { subscriptionsApi, tariffsApi, settingsApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Button, Field, Icon, Input, Modal, Select } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import { addDays, formatMoney, today } from '@/shared/lib/date'
import type { Member, PaymentMethod } from '@/shared/types'

/**
 * Abonement sotish oynasi — tarif, boshlanish, chegirma, to'lov (to'liq/qismli/aralash).
 * Chegirma limiti `settings.receptionDiscountLimit`dan olinadi; undan oshi direktor tasdig'iga ketadi.
 */
export default function SellModal({
  open,
  onClose,
  member,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  member: Member
  onSaved: () => void
}) {
  const user = useAuthStore((s) => s.user)!
  const { t } = useTranslation()
  const pushToast = useUiStore((s) => s.pushToast)
  const [tariffId, setTariffId] = useState('')
  const [startMode, setStartMode] = useState<'today' | 'first_visit'>('today')
  const [discountMode, setDiscountMode] = useState<'percent' | 'amount'>('percent')
  const [discountPercent, setDiscountPercent] = useState(0)
  const [discountAmount, setDiscountAmount] = useState(0)
  const [discountReason, setDiscountReason] = useState('')
  const [payMode, setPayMode] = useState<'full' | 'partial'>('full')
  const [paidNow, setPaidNow] = useState(0)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [secondMethod, setSecondMethod] = useState<PaymentMethod>('terminal')
  const [secondAmount, setSecondAmount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const { data: tariffs } = useQuery({ queryKey: ['tariffs'], queryFn: () => tariffsApi.list() })
  const { data: cfg } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })
  const activeTariffs = (tariffs ?? []).filter((x) => x.isActive)
  const tariff = activeTariffs.find((x) => x.id === tariffId)

  const price = tariff?.price ?? 0
  const discountValue = Math.max(0, Math.min(price, Math.round((price * discountPercent) / 100) + discountAmount))
  const total = Math.max(0, price - discountValue)
  const limit = cfg?.receptionDiscountLimit ?? 10
  const discountPercentOfPrice = price > 0 ? (discountValue / price) * 100 : 0
  const exceeds = user.role !== 'director' && (discountPercent > limit || discountPercentOfPrice > limit)
  const effectivePaid = payMode === 'full' ? total : Math.min(paidNow, total)
  const debtLeft = Math.max(0, total - effectivePaid)

  const mutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.sell(
        {
          memberId: member.id,
          tariffId,
          startMode,
          discountPercent,
          discountAmount,
          discountReason: discountReason || undefined,
          paidNow: effectivePaid,
          splits:
            secondAmount > 0
              ? [
                  { method, amount: Math.max(0, effectivePaid - secondAmount) },
                  { method: secondMethod, amount: Math.min(secondAmount, effectivePaid) },
                ].filter((s) => s.amount > 0)
              : [{ method, amount: effectivePaid }],
        },
        user,
      ),
    onSuccess: (res) => {
      onSaved()
      onClose()
      if (res.approval) pushToast('info', t('subscriptions.discountAwaitApproval'))
      if (res.payment) window.open(`/print/receipt/${res.payment.id}`, '_blank')
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t('common.error')),
  })

  const submit = () => {
    setError(null)
    if (!tariffId) return setError(t('common.selectTariff'))
    if (discountValue > 0 && !discountReason.trim()) {
      return setError(t('subscriptions.discountReasonRequired'))
    }
    mutation.mutate()
  }

  const optionBtn = (active: boolean) =>
    cn(
      'rounded-control border px-3 py-2 text-left text-2sm font-semibold transition-colors',
      active
        ? 'border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200'
        : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50',
    )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('subscriptions.sellTitle')}
      subtitle={member.fullName}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={mutation.isPending} icon={<Icon name="check" className="h-4 w-4" />}>
            {t('subscriptions.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('subscriptions.tariff')} required className="sm:col-span-2">
          <Select
            value={tariffId}
            onChange={(e) => {
              setTariffId(e.target.value)
              setDiscountPercent(0)
              setDiscountAmount(0)
              setPaidNow(0)
              setSecondAmount(0)
            }}
          >
            <option value="">{t('common.selectTariff')}</option>
            {activeTariffs.map((tf) => (
              <option key={tf.id} value={tf.id}>
                {tf.name} — {formatMoney(tf.price)}
                {tf.durationDays ? ` · ${tf.durationDays} ${t('common.days')}` : ''}
                {tf.visitsLimit ? ` · ${tf.visitsLimit} ${t('common.visits')}` : ''}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('subscriptions.startFrom')} className="sm:col-span-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {(['today', 'first_visit'] as const).map((mode) => (
              <button key={mode} onClick={() => setStartMode(mode)} className={optionBtn(startMode === mode)}>
                {mode === 'today' ? t('subscriptions.startToday') : t('subscriptions.startFirstVisit')}
                <span className="mt-0.5 block text-2xs font-normal text-ink-400">
                  {mode === 'today'
                    ? `${today()} — ${addDays(today(), tariff?.durationDays ?? 30)}`
                    : `${t('settings.firstVisitWait')}: ${cfg?.firstVisitWaitDays ?? 30} ${t('common.days')}`}
                </span>
              </button>
            ))}
          </div>
        </Field>

        <Field label={t('subscriptions.discount')}>
          <div className="flex gap-2">
            <Select
              value={discountMode}
              onChange={(e) => setDiscountMode(e.target.value as 'percent' | 'amount')}
              className="w-24"
            >
              <option value="percent">%</option>
              <option value="amount">{t('common.currency')}</option>
            </Select>
            {discountMode === 'percent' ? (
              <Input
                type="number"
                min={0}
                max={100}
                value={discountPercent}
                onChange={(e) => {
                  setDiscountPercent(Number(e.target.value))
                  setDiscountAmount(0)
                }}
                placeholder="0"
              />
            ) : (
              <Input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => {
                  setDiscountAmount(Number(e.target.value))
                  setDiscountPercent(0)
                }}
                placeholder="0"
              />
            )}
          </div>
        </Field>

        <Field label={t('subscriptions.discountReason')} required={discountValue > 0}>
          <Input
            value={discountReason}
            onChange={(e) => setDiscountReason(e.target.value)}
            placeholder={t('subscriptions.discountReasonPlaceholder')}
          />
        </Field>

        {exceeds && (
          <div className="flex items-start gap-2 rounded-control bg-warning-50 px-3 py-2.5 text-xs text-warning-800 ring-1 ring-inset ring-warning-200/70 sm:col-span-2">
            <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t('subscriptions.discountAwaitApproval')} (limit {limit}%)
            </span>
          </div>
        )}

        <Field label={t('subscriptions.payment')}>
          <div className="grid grid-cols-2 gap-2">
            {(['full', 'partial'] as const).map((mode) => (
              <button key={mode} onClick={() => setPayMode(mode)} className={optionBtn(payMode === mode)}>
                {mode === 'full' ? t('receipt.total') : t('subscriptions.paidNow')}
              </button>
            ))}
          </div>
        </Field>

        {payMode === 'partial' && (
          <Field label={t('subscriptions.paidNow')}>
            <Input type="number" min={0} value={paidNow} onChange={(e) => setPaidNow(Number(e.target.value))} />
          </Field>
        )}

        <Field label={t('subscriptions.paymentMethod')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="cash">{t('subscriptions.cash')}</option>
            <option value="terminal">{t('subscriptions.terminal')}</option>
            <option value="p2p">{t('subscriptions.p2p')}</option>
          </Select>
        </Field>

        <Field label={t('subscriptions.mixed')} hint={t('subscriptions.mixedHint')}>
          <div className="flex gap-2">
            <Select
              value={secondMethod}
              onChange={(e) => setSecondMethod(e.target.value as PaymentMethod)}
              className="w-28"
            >
              <option value="terminal">{t('subscriptions.terminal')}</option>
              <option value="cash">{t('subscriptions.cash')}</option>
              <option value="p2p">{t('subscriptions.p2p')}</option>
            </Select>
            <Input type="number" min={0} value={secondAmount} onChange={(e) => setSecondAmount(Number(e.target.value))} />
          </div>
        </Field>

        <div className="rounded-control bg-ink-50 p-3 ring-1 ring-inset ring-ink-100 sm:col-span-2">
          <dl className="space-y-1 text-2sm">
            <SummaryRow label={t('subscriptions.price')} value={formatMoney(price)} />
            {discountValue > 0 && (
              <SummaryRow label={t('subscriptions.discount')} value={`− ${formatMoney(discountValue)}`} tone="amber" />
            )}
            <SummaryRow label={t('receipt.total')} value={formatMoney(total)} bold />
            <SummaryRow label={t('receipt.paid')} value={formatMoney(effectivePaid)} tone="green" />
            {debtLeft > 0 && <SummaryRow label={t('subscriptions.debt')} value={formatMoney(debtLeft)} tone="red" />}
          </dl>
        </div>

        {error && <p className="text-xs font-medium text-danger-600 sm:col-span-2">{error}</p>}
      </div>
    </Modal>
  )
}

function SummaryRow({
  label,
  value,
  tone,
  bold,
}: {
  label: string
  value: string
  tone?: 'amber' | 'green' | 'red'
  bold?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className={cn('text-ink-500', bold && 'font-semibold text-ink-800')}>{label}</dt>
      <dd
        className={cn(
          'tabular font-medium',
          bold && 'text-[15px] font-bold text-ink-900',
          tone === 'amber' && 'text-warning-600',
          tone === 'green' && 'text-success-600',
          tone === 'red' && 'text-danger-600',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
