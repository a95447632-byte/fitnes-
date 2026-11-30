import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { expensesApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, Empty, Field, Icon, Input, Modal, Select, Skeleton, Tabs, Textarea } from '@/shared/ui'
import { PageHeader, StatCard } from '@/shared/ui/PageHeader'
import { fmtDate, formatMoney, today } from '@/shared/lib/date'
import type { ExpenseCategory } from '@/shared/types'

const CATEGORIES: ExpenseCategory[] = ['rent', 'utilities', 'salary', 'equipment', 'cleaning', 'marketing', 'other']

export default function ExpensesPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState<ExpenseCategory | 'all'>('all')

  const { data, isLoading } = useQuery({ queryKey: ['expenses'], queryFn: () => expensesApi.list(user) })

  const filtered = useMemo(() => {
    const items = data ?? []
    return cat === 'all' ? items : items.filter((e) => e.category === cat)
  }, [data, cat])

  const total = filtered.reduce((s, e) => s + e.amount, 0)
  const monthTotal = (data ?? [])
    .filter((e) => e.expenseDate.slice(0, 7) === today().slice(0, 7))
    .reduce((s, e) => s + e.amount, 0)

  const create = useMutation({
    mutationFn: (vars: { category: ExpenseCategory; amount: number; expenseDate: string; comment: string }) =>
      expensesApi.create(vars, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['expenses'] })
      pushToast('success', t('common.saved'))
      setOpen(false)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={t('navGroup.operations')}
        icon={<Icon name="receipt" className="h-5 w-5" />}
title={t('expenses.title')}
        subtitle={`${filtered.length} ${t('common.rows')}`}
        actions={
          <Button onClick={() => setOpen(true)} icon={<Icon name="plus" className="h-4 w-4" />}>
            {t('expenses.new')}
          </Button>
        }
      />

      <div className="mb-3 grid gap-3 sm:grid-cols-3">
          <StatCard label={t('expenses.total')} value={formatMoney(total, { withCurrency: false })} sub={t('common.currency')} tone="red" icon={<Icon name="receipt" className="h-4 w-4" />} />
          <StatCard label={t('reports.month')} value={formatMoney(monthTotal, { withCurrency: false })} sub={t('common.currency')} icon={<Icon name="calendar" className="h-4 w-4" />} />
        <StatCard label={t('common.rows')} value={String(filtered.length)} tone="brand" icon={<Icon name="chart" className="h-4 w-4" />} />
      </div>

      <Tabs
        className="mb-3"
        value={cat}
        onChange={setCat}
        tabs={[{ value: 'all' as const, label: t('common.all') }, ...CATEGORIES.map((c) => ({ value: c, label: t(`expenses.cat.${c}`) }))]}
      />

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !filtered.length ? (
          <Empty title={t('common.empty')} icon="receipt" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {filtered.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-danger-50 text-danger-500">
                  <Icon name="receipt" className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-2sm font-semibold text-ink-900">{e.comment || t(`expenses.cat.${e.category}`)}</p>
                  <p className="text-2xs text-ink-500">
                    {fmtDate(e.expenseDate)} · {t(`expenses.cat.${e.category}`)}
                    {e.source === 'salary' && ` · ${t('expenses.sourceSalary')}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular text-2sm font-bold text-ink-900">{formatMoney(e.amount, { withCurrency: false })}</p>
                  <Badge tone={e.source === 'salary' ? 'blue' : 'gray'}>
                    {e.source === 'salary' ? t('expenses.sourceSalary') : t('expenses.sourceManual')}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ExpenseModal open={open} onClose={() => setOpen(false)} onSubmit={(v) => create.mutate(v)} loading={create.isPending} />
    </div>
  )
}

function ExpenseModal({
  open,
  onClose,
  onSubmit,
  loading,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (v: { category: ExpenseCategory; amount: number; expenseDate: string; comment: string }) => void
  loading: boolean
}) {
  const { t } = useTranslation()
  const [category, setCategory] = useState<ExpenseCategory>('utilities')
  const [amount, setAmount] = useState(0)
  const [expenseDate, setExpenseDate] = useState(today())
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('expenses.new')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={() => {
              if (amount <= 0 || !comment.trim()) {
                setError(t('common.required'))
                return
              }
              setError(null)
              onSubmit({ category, amount, expenseDate, comment: comment.trim() })
            }}
            loading={loading}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('expenses.category')}>
          <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`expenses.cat.${c}`)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('expenses.amount')} required>
          <Input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} autoFocus />
        </Field>
        <Field label={t('expenses.date')}>
          <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
        </Field>
        <Field label={t('expenses.comment')} required>
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
        </Field>
        {error && <p className="text-xs text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}

