import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, membersApi, subscriptionsApi, tariffsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { can } from '@/shared/lib/permissions'
import { Badge, Button, Card, Empty, Field, Icon, Input, Modal, Select, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { formatMoney } from '@/shared/lib/date'
import type { PaymentMethod, TariffPlan, TariffType } from '@/shared/types'

export default function TariffsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [editing, setEditing] = useState<TariffPlan | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [activating, setActivating] = useState<TariffPlan | null>(null)
  const canManage = can(user, 'tariffs.manage')
  const canSell = can(user, 'subscriptions.sell')

  const { data, isLoading } = useQuery({ queryKey: ['tariffs'], queryFn: () => tariffsApi.list() })

  const toggle = useMutation({
    mutationFn: (tf: TariffPlan) => tariffsApi.update(tf.id, { isActive: !tf.isActive }, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tariffs'] })
      pushToast('success', t('common.saved'))
    },
  })

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={t('navGroup.sales')}
        icon={<Icon name="tag" className="h-5 w-5" />}
title={t('tariffs.title')}
        subtitle={!canManage ? t('tariffs.readOnly') : t('tariffs.cannotDelete')}
        actions={
          canManage && (
            <Button icon={<Icon name="plus" className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              {t('tariffs.new')}
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <Empty title={t('common.empty')} icon="tag" />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((tf) => (
            <Card key={tf.id} className={tf.isActive ? '' : 'bg-ink-50/60 opacity-80'}>
              <div className="flex items-start justify-between gap-2 p-4 pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-[15px] font-bold text-ink-900">{tf.name}</h3>
                    {!tf.isActive && <Badge tone="gray">{t('tariffs.deactivate')}</Badge>}
                  </div>
                  <p className="mt-0.5 text-2xs text-ink-500">
                    {tf.type === 'days'
                      ? t('tariffs.typeDays')
                      : tf.type === 'visits'
                        ? t('tariffs.typeVisits')
                        : t('tariffs.typeCombined')}
                  </p>
                </div>
                <Icon name="tag" className="h-5 w-5 text-ink-300" />
              </div>

              <div className="px-4 pb-3">
                <p className="tabular text-2xl font-bold tracking-tight text-brand-700">
                  {formatMoney(tf.price, { withCurrency: false })}
                  <span className="ml-1 text-xs font-medium text-ink-400">so'm</span>
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-2 border-t border-ink-100 px-4 py-2.5 text-2xs">
                <div>
                  <dt className="text-ink-400">{t('tariffs.durationDays')}</dt>
                  <dd className="font-semibold text-ink-800">{tf.durationDays ?? t('tariffs.unlimited')}</dd>
                </div>
                <div>
                  <dt className="text-ink-400">{t('tariffs.visitsLimit')}</dt>
                  <dd className="font-semibold text-ink-800">{tf.visitsLimit ?? t('tariffs.unlimited')}</dd>
                </div>
                <div>
                  <dt className="text-ink-400">{t('tariffs.allowedFrom')}</dt>
                  <dd className="font-semibold text-ink-800">{tf.allowedFrom ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-ink-400">{t('tariffs.allowedTo')}</dt>
                  <dd className="font-semibold text-ink-800">{tf.allowedTo ?? '—'}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 border-t border-ink-100 px-4 py-2.5">
                {canSell && tf.isActive && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setActivating(tf)}
                    icon={<Icon name="check" className="h-3.5 w-3.5" />}
                  >
                    Faollashtirish
                  </Button>
                )}
                {canManage && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setEditing(tf)} icon={<Icon name="edit" className="h-3.5 w-3.5" />}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      size="sm"
                      variant={tf.isActive ? 'ghost' : 'secondary'}
                      onClick={() => toggle.mutate(tf)}
                      className="ml-auto"
                    >
                      {tf.isActive ? t('tariffs.deactivate') : t('tariffs.activate')}
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <TariffModal
        key={editing?.id ?? 'new'}
        open={createOpen || !!editing}
        tariff={editing}
        onClose={() => {
          setCreateOpen(false)
          setEditing(null)
        }}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['tariffs'] })
          pushToast('success', t('common.saved'))
        }}
        onError={(m) => pushToast('error', m)}
      />

      <ActivateTariffModal
        key={activating?.id ?? 'none'}
        tariff={activating}
        onClose={() => setActivating(null)}
        onActivated={(memberId) => {
          void qc.invalidateQueries({ queryKey: ['members'] })
          pushToast('success', t('common.saved'))
          setActivating(null)
          navigate(`/members/${memberId}`)
        }}
        onError={(m) => pushToast('error', m)}
      />
    </div>
  )
}

function TariffModal({
  open,
  tariff,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean
  tariff: TariffPlan | null
  onClose: () => void
  onSaved: () => void
  onError: (m: string) => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [name, setName] = useState(tariff?.name ?? '')
  const [type, setType] = useState<TariffType>(tariff?.type ?? 'days')
  const [durationDays, setDurationDays] = useState(String(tariff?.durationDays ?? 30))
  const [visitsLimit, setVisitsLimit] = useState(String(tariff?.visitsLimit ?? ''))
  const [price, setPrice] = useState(String(tariff?.price ?? 450000))
  const [allowedFrom, setAllowedFrom] = useState(tariff?.allowedFrom ?? '07:00')
  const [allowedTo, setAllowedTo] = useState(tariff?.allowedTo ?? '23:00')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        type,
        durationDays: type === 'visits' ? (durationDays ? Number(durationDays) : null) : Number(durationDays),
        visitsLimit: type === 'days' ? null : visitsLimit ? Number(visitsLimit) : null,
        price: Number(price),
        allowedFrom,
        allowedTo,
      }
      return tariff
        ? tariffsApi.update(tariff.id, payload, user)
        : tariffsApi.create({ ...payload, isActive: true }, user)
    },
    onSuccess: () => {
      onSaved()
      onClose()
    },
    onError: (e: Error) => onError(e.message),
  })

  const submit = () => {
    if (name.trim().length < 2) {
      setError(t('common.required'))
      return
    }
    if (!Number(price) || Number(price) <= 0) {
      setError(t('common.required'))
      return
    }
    setError(null)
    mutation.mutate()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tariff ? t('tariffs.edit') : t('tariffs.new')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={mutation.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={t('tariffs.name')} required className="sm:col-span-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('tariffs.exampleName')} autoFocus />
        </Field>
        <Field label={t('tariffs.type')}>
          <Select value={type} onChange={(e) => setType(e.target.value as TariffType)}>
            <option value="days">{t('tariffs.typeDays')}</option>
            <option value="visits">{t('tariffs.typeVisits')}</option>
            <option value="combined">{t('tariffs.typeCombined')}</option>
          </Select>
        </Field>
        <Field label={t('tariffs.price')} required>
          <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        {type !== 'visits' && (
          <Field label={t('tariffs.durationDays')}>
            <Input type="number" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} />
          </Field>
        )}
        {type !== 'days' && (
          <Field label={t('tariffs.visitsLimit')}>
            <Input type="number" value={visitsLimit} onChange={(e) => setVisitsLimit(e.target.value)} placeholder="12" />
          </Field>
        )}
        <Field label={t('tariffs.allowedFrom')}>
          <Input type="time" value={allowedFrom} onChange={(e) => setAllowedFrom(e.target.value)} />
        </Field>
        <Field label={t('tariffs.allowedTo')}>
          <Input type="time" value={allowedTo} onChange={(e) => setAllowedTo(e.target.value)} />
        </Field>
        {error && <p className="sm:col-span-2 text-xs font-medium text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}

function ActivateTariffModal({
  tariff,
  onClose,
  onActivated,
  onError,
}: {
  tariff: TariffPlan | null
  onClose: () => void
  onActivated: (memberId: string) => void
  onError: (msg: string) => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [step, setStep] = useState<'confirm' | 'form'>('confirm')
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [search, setSearch] = useState('')
  const [memberId, setMemberId] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [startMode, setStartMode] = useState<'today' | 'first_visit'>('today')
  const [method, setMethod] = useState<PaymentMethod>('cash')

  const { data: members } = useQuery({
    queryKey: ['members'],
    queryFn: () => membersApi.list(user),
    enabled: !!tariff && step === 'form' && mode === 'existing',
  })

  const filtered = (members ?? [])
    .filter((item) => {
      const q = search.trim().toLowerCase()
      if (!q) return true
      return item.member.fullName.toLowerCase().includes(q) || item.member.phone.includes(q)
    })
    .slice(0, 20)

  const mutation = useMutation({
    mutationFn: async () => {
      if (!tariff) throw new Error('No tariff')
      let targetId = memberId
      if (mode === 'new') {
        if (fullName.trim().length < 3) throw new ApiError('invalid_name', t('common.required'))
        const created = await membersApi.create(
          {
            fullName: fullName.trim(),
            phone: phone.trim(),
            gender: 'male',
          },
          user,
        )
        targetId = created.id
      }
      if (!targetId) throw new ApiError('member_required', t('common.required'))
      await subscriptionsApi.sell(
        {
          memberId: targetId,
          tariffId: tariff.id,
          startMode,
          discountPercent: 0,
          discountAmount: 0,
          paidNow: tariff.price,
          splits: [{ method, amount: tariff.price }],
        },
        user,
      )
      return targetId
    },
    onSuccess: (targetId) => onActivated(targetId),
    onError: (e) => onError(e instanceof ApiError ? e.message : t('common.error')),
  })

  return (
    <Modal
      open={!!tariff}
      onClose={onClose}
      title={step === 'confirm' ? 'Tarifni faollashtirasizmi?' : `Faollashtirish: ${tariff?.name ?? ''}`}
      size="sm"
      footer={
        step === 'confirm' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => setStep('form')} icon={<Icon name="check" className="h-4 w-4" />}>
              Ha, davom etish
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => setStep('confirm')}>
              Orqaga
            </Button>
            <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
              Tasdiqlash
            </Button>
          </>
        )
      }
    >
      {tariff && step === 'confirm' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
            <p className="font-display text-base font-bold text-ink-900">{tariff.name}</p>
            <p className="tabular mt-1 text-xl font-extrabold text-brand-700">{formatMoney(tariff.price)}</p>
          </div>
          <p className="text-sm text-ink-600">
            Ha tugmasini bossangiz, mijoz ma’lumotlarini kiritib ushbu tarifni faollashtirishingiz mumkin.
          </p>
        </div>
      )}

      {tariff && step === 'form' && (
        <div className="space-y-3">
          <div className="flex rounded-xl bg-ink-100 p-1">
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'existing' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
              }`}
            >
              Mavjud a’zo
            </button>
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'new' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
              }`}
            >
              Yangi a’zo
            </button>
          </div>

          {mode === 'existing' ? (
            <>
              <Field label={t('common.search')}>
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('members.searchNameOrPhone')}
                />
              </Field>
              <Field label={t('members.title')} required>
                <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                  <option value="">— Tanlang —</option>
                  {filtered.map((item) => (
                    <option key={item.member.id} value={item.member.id}>
                      {item.member.fullName} ({item.member.phone})
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          ) : (
            <>
              <Field label={t('members.fullName')} required>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t('common.exampleFullName')} />
              </Field>
              <Field label={t('members.phone')} required hint="+998XXXXXXXXX">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 90 123 45 67" />
              </Field>
            </>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <Field label={t('subscriptions.startMode')}>
              <Select value={startMode} onChange={(e) => setStartMode(e.target.value as 'today' | 'first_visit')}>
                <option value="today">{t('subscriptions.startToday')}</option>
                <option value="first_visit">{t('subscriptions.startFirstVisit')}</option>
              </Select>
            </Field>
            <Field label={t('receipt.method')}>
              <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                <option value="cash">{t('cashbox.methods.cash')}</option>
                <option value="terminal">{t('cashbox.methods.terminal')}</option>
                <option value="p2p">{t('cashbox.methods.p2p')}</option>
              </Select>
            </Field>
          </div>
        </div>
      )}
    </Modal>
  )
}


