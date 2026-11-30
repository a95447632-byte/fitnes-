import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cashboxApi } from '@/api/client'
import { salesApi } from '@/api/shop'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { canVoidDirectly } from '@/shared/lib/permissions'
import { Badge, Button, Card, CardHeader, Empty, Field, Icon, Input, Modal, Skeleton, Textarea } from '@/shared/ui'
import { PageHeader, StatCard } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { fmtDateTime, fmtTime, formatMoney } from '@/shared/lib/date'
import type { Payment } from '@/shared/types'

export default function CashboxPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [openModal, setOpenModal] = useState(false)
  const [closeModal, setCloseModal] = useState(false)
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null)

  const { data: shift, isLoading } = useQuery({
    queryKey: ['shift', 'current'],
    queryFn: () => cashboxApi.currentShift(),
    refetchInterval: 30_000,
  })
  const { data: shifts } = useQuery({ queryKey: ['shifts'], queryFn: () => cashboxApi.shifts(user) })
  const { data: payments } = useQuery({
    queryKey: ['shift', shift?.id, 'payments'],
    queryFn: () => cashboxApi.shiftPayments(shift!.id, user),
    enabled: !!shift,
    refetchInterval: 30_000,
  })
  const { data: sales } = useQuery({
    queryKey: ['shift', shift?.id, 'sales'],
    queryFn: () => salesApi.byShift(shift!.id, user),
    enabled: !!shift,
    refetchInterval: 30_000,
  })

  const stats = useMemo(() => {
    const list = payments ?? []
    const paid = list.filter((p) => p.status === 'paid')
    const paidSales = (sales ?? []).filter((s) => s.status === 'paid')
    const byMethod = { cash: 0, terminal: 0, p2p: 0 }
    for (const p of paid) {
      for (const s of p.splits) byMethod[s.method] += s.amount
    }
    for (const s of paidSales) {
      for (const x of s.splits) byMethod[x.method] += x.amount
    }
    return {
      total: paid.reduce((s, p) => s + p.amount, 0) + paidSales.reduce((s, x) => s + x.total, 0),
      count: paid.length + paidSales.length,
      byMethod,
    }
  }, [payments, sales])

  const shiftAction = useMutation({
    mutationFn: async (vars: { kind: 'open'; openingCash: number } | { kind: 'close'; actualCash: number; comment: string }) => {
      if (vars.kind === 'open') return cashboxApi.openShift(vars.openingCash, user)
      return cashboxApi.closeShift(shift!.id, vars.actualCash, vars.comment, user)
    },
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: ['shift'] })
      void qc.invalidateQueries({ queryKey: ['shifts'] })
      pushToast('success', vars.kind === 'open' ? t('cashbox.opened') : t('cashbox.closed'))
      setOpenModal(false)
      setCloseModal(false)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const voidAction = useMutation({
    mutationFn: async (vars: { payment: Payment; reason: string; direct: boolean; type: 'void' | 'refund' }) => {
      if (vars.direct) {
        return vars.type === 'refund'
          ? cashboxApi.refund(vars.payment.id, vars.reason, user)
          : cashboxApi.voidDirect(vars.payment.id, vars.reason, user)
      }
      return cashboxApi.requestVoid(vars.payment.id, vars.reason, user, vars.type)
    },
    onSuccess: (_r, vars) => {
      void qc.invalidateQueries({ queryKey: ['shift'] })
      void qc.invalidateQueries({ queryKey: ['approvals'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
      void qc.invalidateQueries({ queryKey: ['member'] })
      pushToast(
        'success',
        vars.direct
          ? vars.type === 'refund'
            ? t('cashbox.refundDone')
            : t('cashbox.voidDone')
          : t('cashbox.voidRequestSent'),
      )
      setVoidTarget(null)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })


  const expected = shift ? shift.openingCash + stats.byMethod.cash : 0

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={t('navGroup.sales')}
        icon={<Icon name="wallet" className="h-5 w-5" />}
title={t('cashbox.title')}
        subtitle={shift ? `${t('cashbox.openedAt')}: ${fmtDateTime(shift.openedAt)}` : t('cashbox.noShift')}
        actions={
          shift ? (
            <Button
              variant="outline"
              onClick={() => setCloseModal(true)}
              icon={<Icon name="wallet" className="h-4 w-4" />}
              className="border-danger-200 text-danger-600 hover:bg-danger-50"
            >
              {t('cashbox.closeShift')}
            </Button>
          ) : (
            <Button onClick={() => setOpenModal(true)} icon={<Icon name="wallet" className="h-4 w-4" />}>
              {t('cashbox.openShift')}
            </Button>
          )
        }
      />

      {isLoading ? (
        <Skeleton className="h-28 w-full" />
      ) : !shift ? (
        <Card className="border-dashed">
          <Empty title={t('cashbox.noShift')} hint={t('cashbox.openShiftHint')} icon="wallet" />
        </Card>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={t('cashbox.openingCash')} value={formatMoney(shift.openingCash, { withCurrency: false })} sub={t('common.currency')} icon={<Icon name="money" className="h-4 w-4" />} />
            <StatCard label={t('cashbox.expectedCash')} value={formatMoney(expected, { withCurrency: false })} sub={t('common.currency')} tone="brand" icon={<Icon name="wallet" className="h-4 w-4" />} />
            <StatCard label={t('reports.income')} value={formatMoney(stats.total, { withCurrency: false })} sub={`${stats.count} ${t('cashbox.paymentCount')}`} tone="green" icon={<Icon name="chart" className="h-4 w-4" />} />
            <StatCard label={t('cashbox.openedAt')} value={`${fmtTime(shift.openedAt)}`} sub={t('cashbox.openedBy')} icon={<Icon name="clock" className="h-4 w-4" />} />
          </div>

          <div className="mb-3 grid gap-2.5 sm:grid-cols-3">
            {(['cash', 'terminal', 'p2p'] as const).map((m) => (
              <Card key={m} className="relative overflow-hidden p-4">
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-y-0 left-0 w-1',
                    m === 'cash' ? 'bg-brand-400' : 'bg-sky-400',
                  )}
                />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-3xs font-extrabold uppercase tracking-[0.12em] text-ink-400">
                      {t(`cashbox.methods.${m}`)}
                    </p>
                    <p className="stat-number mt-2 text-stat text-ink-900">
                      {formatMoney(stats.byMethod[m], { withCurrency: false })}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-[4px]',
                      m === 'cash' ? 'bg-brand-100 text-brand-900' : 'bg-sky-50 text-sky-600',
                    )}
                  >
                    <Icon name={m === 'cash' ? 'money' : 'card'} className="h-4 w-4" />
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <CardHeader title={t('cashbox.shiftPayments')} subtitle={t('cashbox.closedWarning')} action={<Badge tone="brand">{payments?.length ?? 0}</Badge>} />
            {!payments?.length ? (
              <Empty title={t('common.empty')} icon="money" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 bg-ink-50/60 text-2xs uppercase tracking-wide text-ink-500">
                      <th className="px-4 py-2 font-semibold">№</th>
                      <th className="px-3 py-2 font-semibold">{t('common.date')}</th>
                      <th className="px-3 py-2 font-semibold">{t('common.amount')}</th>
                      <th className="px-3 py-2 font-semibold">{t('receipt.method')}</th>
                      <th className="px-3 py-2 font-semibold">{t('common.status')}</th>
                      <th className="px-4 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="transition hover:bg-ink-50/50">
                        <td className="px-4 py-2 font-mono text-xs text-ink-500">{p.number}</td>
                        <td className="px-3 py-2 text-2sm text-ink-600">{fmtDateTime(p.createdAt)}</td>
                        <td className="tabular px-3 py-2 font-semibold text-ink-900">{formatMoney(p.amount)}</td>
                        <td className="px-3 py-2 text-2sm text-ink-600">
                          {p.splits.map((s) => `${t(`cashbox.methods.${s.method}`)} ${formatMoney(s.amount, { withCurrency: false })}`).join(' + ')}
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={p.status === 'paid' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>
                            {t(`cashbox.status${p.status === 'paid' ? 'Paid' : p.status === 'refunded' ? 'Refunded' : p.status === 'voided' ? 'Voided' : 'Pending'}`)}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/print/receipt/${p.id}`}
                              target="_blank"
                              className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 transition hover:bg-ink-50"
                            >
                              {t('cashbox.printReceipt')}
                            </Link>
                            {p.status === 'paid' && (
                              <button
                                onClick={() => setVoidTarget(p)}
                                className="rounded-lg border border-danger-200 px-2 py-1 text-2xs font-medium text-danger-600 transition hover:bg-danger-50"
                              >
                                {canVoidDirectly(user) ? t('cashbox.void') : t('cashbox.voidRequest')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <Card className="mt-3 overflow-hidden">
        <CardHeader title={t('cashbox.title')} subtitle={t('cashbox.closedShifts')} />
        <ul className="divide-y divide-ink-100">
          {(shifts ?? [])
            .filter((s) => s.closedAt)
            .slice(0, 8)
            .map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-2sm">
                <span className="font-medium text-ink-800">{fmtDateTime(s.openedAt)}</span>
                <span className="text-ink-400">→ {s.closedAt ? fmtTime(s.closedAt) : '—'}</span>
                <span className="text-ink-500">
                  {t('cashbox.expectedCash')}: <b className="tabular text-ink-800">{formatMoney(s.expectedCash ?? 0, { withCurrency: false })}</b>
                </span>
                <span className="text-ink-500">
                  {t('cashbox.actualCash')}: <b className="tabular text-ink-800">{formatMoney(s.actualCash ?? 0, { withCurrency: false })}</b>
                </span>
                <Badge tone={s.difference === 0 ? 'green' : 'red'}>
                  {t('cashbox.difference')}: {formatMoney(s.difference ?? 0, { withCurrency: false })}
                </Badge>
              </li>
            ))}
        </ul>
      </Card>

      <OpenShiftModal open={openModal} onClose={() => setOpenModal(false)} onSubmit={(v) => shiftAction.mutate({ kind: 'open', openingCash: v })} loading={shiftAction.isPending} />
      {shift && (
        <CloseShiftModal
          open={closeModal}
          onClose={() => setCloseModal(false)}
          expected={expected}
          onSubmit={(actualCash, comment) => shiftAction.mutate({ kind: 'close', actualCash, comment })}
          loading={shiftAction.isPending}
        />
      )}
      {voidTarget && (
        <VoidModal
          payment={voidTarget}
          direct={canVoidDirectly(user)}
          loading={voidAction.isPending}
          onClose={() => setVoidTarget(null)}
          onSubmit={(reason, type) =>
            voidAction.mutate({ payment: voidTarget, reason, direct: canVoidDirectly(user), type })
          }
        />
      )}
    </div>
  )
}

function OpenShiftModal({ open, onClose, onSubmit, loading }: { open: boolean; onClose: () => void; onSubmit: (cash: number) => void; loading: boolean }) {
  const { t } = useTranslation()
  const [cash, setCash] = useState(500000)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('cashbox.openShift')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button onClick={() => onSubmit(cash)} loading={loading}>{t('cashbox.openShift')}</Button>
        </>
      }
    >
      <Field label={t('cashbox.openingCash')}>
        <Input type="number" value={cash} onChange={(e) => setCash(Number(e.target.value))} autoFocus />
      </Field>
    </Modal>
  )
}

function CloseShiftModal({
  open,
  onClose,
  expected,
  onSubmit,
  loading,
}: {
  open: boolean
  onClose: () => void
  expected: number
  onSubmit: (actual: number, comment: string) => void
  loading: boolean
}) {
  const { t } = useTranslation()
  const [actual, setActual] = useState(expected)
  const [comment, setComment] = useState('')
  const diff = actual - expected
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('cashbox.closeShift')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="danger" onClick={() => onSubmit(actual, comment)} loading={loading}>{t('cashbox.closeShift')}</Button>
        </>
      }
    >
      <div className="grid gap-3">
        <div className="rounded-xl bg-ink-50 px-3 py-2 text-2sm text-ink-600">
          {t('cashbox.expectedCash')}: <b className="tabular">{formatMoney(expected)}</b>
        </div>
        <Field label={t('cashbox.actualCash')}>
          <Input type="number" value={actual} onChange={(e) => setActual(Number(e.target.value))} autoFocus />
        </Field>
        <div className={cn('rounded-xl px-3 py-2 text-2sm font-medium', diff === 0 ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-700')}>
          {t('cashbox.difference')}: {formatMoney(diff)}
        </div>
        <Field label={t('common.comment')}>
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
        </Field>
        <p className="text-2xs text-ink-400">{t('cashbox.closedWarning')}</p>
      </div>
    </Modal>
  )
}

function VoidModal({
  payment,
  direct,
  onClose,
  onSubmit,
  loading,
}: {
  payment: Payment
  direct: boolean
  onClose: () => void
  onSubmit: (reason: string, type: 'void' | 'refund') => void
  loading: boolean
}) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  const [type, setType] = useState<'void' | 'refund'>('void')
  return (
    <Modal
      open
      onClose={onClose}
      title={
        direct
          ? type === 'refund'
            ? t('cashbox.refund')
            : t('cashbox.voidDone')
          : t('cashbox.voidRequest')
      }
      subtitle={`№ ${payment.number} · ${formatMoney(payment.amount)}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="danger" onClick={() => onSubmit(reason, type)} loading={loading} disabled={!reason.trim()}>
            {direct ? t('common.confirm') : t('cashbox.voidRequest')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {direct && (
          <Field label={t('common.status')}>
            <div className="grid grid-cols-2 gap-2">
              {(['void', 'refund'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setType(k)}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-2sm font-medium transition',
                    type === k
                      ? 'border-danger-400 bg-danger-50 text-danger-700 ring-1 ring-danger-200'
                      : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50',
                  )}
                >
                  {k === 'void' ? t('cashbox.voidDone') : t('cashbox.refund')}
                </button>
              ))}
            </div>
          </Field>
        )}
        <Field label={t('cashbox.voidReason')} required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus />
        </Field>
        <p className="text-2xs text-ink-400">
          {direct ? t('cashbox.voidDirectHint') : t('cashbox.voidRequestHint')}
        </p>
      </div>
    </Modal>
  )
}





