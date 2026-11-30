import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { trainersApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, CardHeader, Empty, Field, Icon, Input, Modal, Select, Skeleton } from '@/shared/ui'
import { PageHeader, MemberAvatar } from '@/shared/ui/PageHeader'
import { addDays, fmtDate, formatMoney, today } from '@/shared/lib/date'
import type { SalaryPayment, Trainer } from '@/shared/types'

export default function TrainersPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [open, setOpen] = useState(false)
  const [payTarget, setPayTarget] = useState<SalaryPayment | null>(null)

  const { data: trainers, isLoading } = useQuery({ queryKey: ['trainers'], queryFn: () => trainersApi.list() })
  const { data: salaries } = useQuery({ queryKey: ['salaries'], queryFn: () => trainersApi.pendingSalaries() })

  const calc = useMutation({
    mutationFn: (trainerId: string) =>
      trainersApi.calculate(
        {
          trainerId,
          periodFrom: addDays(today(), -30),
          periodTo: today(),
        },
        user,
      ),
    onSuccess: (s) => {
      void qc.invalidateQueries({ queryKey: ['salaries'] })
      setPayTarget(s)
      pushToast('info', `${s.trainerName}: ${formatMoney(s.amount)} · ${s.sessionsCount} dars`)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const pay = useMutation({
    mutationFn: (id: string) => trainersApi.pay(id, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['salaries'] })
      void qc.invalidateQueries({ queryKey: ['expenses'] })
      pushToast('success', t('trainers.paid'))
      setPayTarget(null)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={t('navGroup.operations')}
        icon={<Icon name="dumbbell" className="h-5 w-5" />}
title={t('trainers.title')}
        subtitle={t('trainers.onlyDelivered')}
        actions={
          <Button onClick={() => setOpen(true)} icon={<Icon name="plus" className="h-4 w-4" />}>
            {t('trainers.new')}
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(trainers ?? []).map((tr) => (
            <Card key={tr.id} className="p-4">
              <div className="flex items-start gap-3">
                <MemberAvatar name={tr.fullName} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-900">{tr.fullName}</p>
                  <p className="truncate text-2xs text-ink-500">{tr.specialty}</p>
                  <p className="tabular text-2xs text-ink-400">{tr.phone}</p>
                </div>
                <Badge tone="brand">
                  {tr.payModel === 'fixed' ? t('trainers.payFixed') : tr.payModel === 'per_session' ? t('trainers.payPerSession') : t('trainers.payPercent')}
                </Badge>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-ink-50 px-3 py-2">
                <span className="text-2xs text-ink-500">{t('trainers.payRate')}</span>
                <span className="tabular text-2sm font-bold text-ink-900">
                  {tr.payModel === 'percent' ? `${tr.payRate}%` : formatMoney(tr.payRate)}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 w-full"
                onClick={() => calc.mutate(tr.id)}
                loading={calc.isPending && calc.variables === tr.id}
                icon={<Icon name="chart" className="h-3.5 w-3.5" />}
              >
                {t('trainers.calculate')} (30 {t('common.days')})
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Card className="mt-3 overflow-hidden">
        <CardHeader title={t('trainers.salary')} subtitle={t('trainers.onlyDelivered')} />
        {!salaries?.length ? (
          <Empty title={t('trainers.pending')} icon="dollar" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {salaries.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-2sm font-semibold text-ink-900">{s.trainerName}</p>
                  <p className="text-2xs text-ink-500">
                    {fmtDate(s.periodFrom)} — {fmtDate(s.periodTo)} · {s.sessionsCount} {t('schedule.sessions').toLowerCase()}
                  </p>
                </div>
                <span className="tabular text-sm font-bold text-ink-900">{formatMoney(s.amount)}</span>
                <Button size="sm" onClick={() => setPayTarget(s)} loading={pay.isPending && pay.variables === s.id}>
                  {t('trainers.pay')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <NewTrainerModal
        open={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['trainers'] })
          pushToast('success', t('common.saved'))
        }}
      />

      {payTarget && (
        <Modal
          open
          onClose={() => setPayTarget(null)}
          title={t('trainers.payTitle')}
          subtitle={`${payTarget.trainerName} · ${formatMoney(payTarget.amount)}`}
          size="sm"
          footer={
            <>
              <Button variant="ghost" onClick={() => setPayTarget(null)}>{t('common.cancel')}</Button>
              <Button onClick={() => pay.mutate(payTarget.id)} loading={pay.isPending}>{t('trainers.pay')}</Button>
            </>
          }
        >
          <div className="space-y-2 text-2sm">
            <div className="flex justify-between rounded-lg bg-ink-50 px-3 py-2">
              <span className="text-ink-500">{t('trainers.period')}</span>
              <span className="font-semibold text-ink-800">
                {fmtDate(payTarget.periodFrom)} — {fmtDate(payTarget.periodTo)}
              </span>
            </div>
            <div className="flex justify-between rounded-lg bg-ink-50 px-3 py-2">
              <span className="text-ink-500">{t('trainers.sessionsCount')}</span>
              <span className="font-semibold text-ink-800">{payTarget.sessionsCount}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-brand-50 px-3 py-2">
              <span className="text-brand-700">{t('trainers.salary')}</span>
              <span className="font-bold text-brand-800">{formatMoney(payTarget.amount)}</span>
            </div>
            <p className="text-2xs text-ink-400">{t('trainers.payInfo')}</p>
          </div>
        </Modal>
      )}
    </div>
  )
}

function NewTrainerModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [payModel, setPayModel] = useState<Trainer['payModel']>('per_session')
  const [payRate, setPayRate] = useState(45000)
  const [createAccount, setCreateAccount] = useState(true)
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: (input: Omit<Trainer, 'id' | 'isActive'>) =>
      trainersApi.create(
        input,
        user,
        createAccount ? { login: login.trim(), password } : undefined,
      ),
    onSuccess: () => {
      onSaved()
      onClose()
      setFullName('')
      setPhone('')
      setSpecialty('')
      setLogin('')
      setPassword('')
      setError(null)
    },
    onError: (e: Error) => setError(e.message),
  })

  const submit = () => {
    setError(null)
    if (createAccount && login.trim().length < 3) {
      setError(t('trainers.accountRequired'))
      return
    }
    if (createAccount && password.length < 8) {
      setError(t('common.minChars'))
      return
    }
    if (!Number.isFinite(payRate) || payRate < 0) {
      setError(t('trainers.invalidRate'))
      return
    }
    mutation.mutate({ fullName: fullName.trim(), phone, specialty, payModel, payRate })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('trainers.new')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={submit}
            loading={mutation.isPending}
            disabled={!fullName.trim()}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('common.fullName')} required>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label={t('common.phone')}>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998XXXXXXXXX" />
        </Field>
        <Field label={t('trainers.specialty')}>
          <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
        </Field>
        <Field label={t('trainers.payModel')}>
          <Select value={payModel} onChange={(e) => setPayModel(e.target.value as Trainer['payModel'])}>
            <option value="fixed">{t('trainers.payFixed')}</option>
            <option value="per_session">{t('trainers.payPerSession')}</option>
            <option value="percent">{t('trainers.payPercent')}</option>
          </Select>
        </Field>
        <Field label={t('trainers.payRate')}>
          <Input type="number" value={payRate} onChange={(e) => setPayRate(Number(e.target.value))} />
        </Field>

        <div className="rounded-xl border border-ink-200 bg-ink-50/60 p-3">
          <label className="flex items-center gap-2 text-2sm font-medium text-ink-800">
            <input
              type="checkbox"
              checked={createAccount}
              onChange={(e) => setCreateAccount(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
            />
            {t('trainers.createAccount')}
          </label>
          <p className="mt-1 text-2xs text-ink-400">{t('trainers.accountHint')}</p>
          {createAccount && (
            <div className="mt-2 grid gap-2">
              <Field label={t('settings.users.login')} required>
                <Input value={login} onChange={(e) => setLogin(e.target.value)} placeholder="trainer2" autoComplete="off" />
              </Field>
              <Field label={t('settings.users.password')} required hint={t('common.minChars')}>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
            </div>
          )}
        </div>
        {error && <p className="text-xs font-medium text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}
