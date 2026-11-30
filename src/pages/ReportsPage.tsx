import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { reportsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { can } from '@/shared/lib/permissions'
import { Badge, Button, Card, CardHeader, Empty, Icon, Skeleton, Tabs } from '@/shared/ui'
import { PageHeader, StatCard } from '@/shared/ui/PageHeader'
import { addDays, fmtDate, formatMoney, today } from '@/shared/lib/date'

type Period = 'today' | 'week' | 'month' | 'custom'

const METHOD_COLORS = ['#128356', '#0ea5e9', '#8b5cf6']
const CAT_COLORS = ['#f97316', '#0ea5e9', '#8b5cf6', '#14b8a6', '#eab308', '#ec4899', '#64748b']

export default function ReportsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [period, setPeriod] = useState<Period>('month')
  const [from, setFrom] = useState(addDays(today(), -29))
  const [to, setTo] = useState(today())

  const showProfit = can(user, 'reports.netProfit')

  const range = useMemo(() => {
    if (period === 'today') return { from: today(), to: today() }
    if (period === 'week') return { from: addDays(today(), -6), to: today() }
    if (period === 'month') return { from: addDays(today(), -29), to: today() }
    return { from, to }
  }, [period, from, to])

  const { data, isLoading } = useQuery({
    queryKey: ['reports', range.from, range.to],
    queryFn: () => reportsApi.summary(range.from, range.to, user),
  })

  const { data: expiring } = useQuery({ queryKey: ['reports', 'expiring'], queryFn: () => reportsApi.expiring(user) })
  const { data: debtors } = useQuery({ queryKey: ['reports', 'debtors'], queryFn: () => reportsApi.debtors(user) })

  const exportExcel = async () => {
    if (!data) return
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        { [t('reports.income')]: data.income, [t('reports.refunds')]: data.refunds, [t('reports.expenses')]: data.expenses, [t('reports.netProfit')]: data.netProfit },
      ]),
      'Summary',
    )
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.byDay.map((d) => ({ [t('common.date')]: d.date, [t('reports.income')]: d.income, [t('reports.expenses')]: d.expenses }))),
      'ByDay',
    )
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(data.byCategory.map((c) => ({ [t('expenses.category')]: t(`expenses.cat.${c.category}`), [t('common.amount')]: c.amount }))),
      'Expenses',
    )
    if (expiring?.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(expiring.map((e) => ({ [t('common.fullName')]: e.member.fullName, [t('common.phone')]: e.member.phone, [t('common.date')]: e.endDate }))),
        'Expiring',
      )
    }
    if (debtors?.length) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(debtors.map((e) => ({ [t('common.fullName')]: e.member.fullName, [t('common.phone')]: e.member.phone, [t('checkin.debt')]: e.debt }))),
        'Debtors',
      )
    }
    XLSX.writeFile(wb, `report-${range.from}_${range.to}.xlsx`)
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={t('navGroup.analytics')}
        icon={<Icon name="chart" className="h-5 w-5" />}
title={t('reports.title')}
        subtitle={`${fmtDate(range.from)} — ${fmtDate(range.to)}`}
        actions={
          <Button variant="outline" onClick={exportExcel} icon={<Icon name="download" className="h-4 w-4" />}>
            {t('reports.exportAll')}
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Tabs
          value={period}
          onChange={setPeriod}
          tabs={[
            { value: 'today', label: t('reports.today') },
            { value: 'week', label: t('reports.week') },
            { value: 'month', label: t('reports.month') },
            { value: 'custom', label: t('reports.custom') },
          ]}
        />
        {period === 'custom' && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-lg border border-ink-200 px-2 text-2sm" />
            <span className="text-ink-400">—</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-lg border border-ink-200 px-2 text-2sm" />
          </div>
        )}
      </div>

      {isLoading || !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label={t('reports.income')}
              value={formatMoney(data.netIncome, { withCurrency: false })}
              sub={t('reports.incomeHint')}
              tone="green"
              icon={<Icon name="money" className="h-4 w-4" />}
            />
            <StatCard
              label={t('reports.expenses')}
              value={formatMoney(data.expenses, { withCurrency: false })}
              sub={`${data.byCategory.length} ${t('expenses.category').toLowerCase()}`}
              tone="red"
              icon={<Icon name="receipt" className="h-4 w-4" />}
            />
            {showProfit && (
              <StatCard
                label={t('reports.netProfit')}
                value={formatMoney(data.netProfit, { withCurrency: false })}
                sub={`${t('reports.income')} − ${t('reports.expenses')}`}
                tone="brand"
                icon={<Icon name="chart" className="h-4 w-4" />}
              />
            )}
            {showProfit && (
              <StatCard
                label={t('pos.todayProfit')}
                value={formatMoney(data.productProfit, { withCurrency: false })}
                sub={`${t('pos.todayTotal')}: ${formatMoney(data.productIncome, { withCurrency: false })}`}
                tone="green"
                icon={<Icon name="receipt" className="h-4 w-4" />}
              />
            )}
            <StatCard
              label={t('reports.visits')}
              value={String(data.checkins)}
              sub={`${t('reports.newMembers')}: ${data.newMembers}`}
              icon={<Icon name="scan" className="h-4 w-4" />}
            />
          </div>

          <div className="mb-3 grid gap-3 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title={t('reports.byDay')} subtitle={`${data.paymentsCount} ${t('cashbox.paymentCount')} · ${t('reports.avgCheck')}: ${formatMoney(data.avgCheck, { withCurrency: false })}`} />
              <div className="h-64 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.byDay} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#128356" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#128356" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef0f2" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: '#90909d' }}
                      tickFormatter={(v: string) => v.slice(5)}
                      interval="preserveStartEnd"
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#90909d' }} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} width={44} />
                    <Tooltip
                      formatter={(v: number, name: string) => [formatMoney(v), name]}
                      labelFormatter={(l: string) => fmtDate(l)}
                      contentStyle={{ fontSize: 12, borderRadius: 10, border: '1px solid #e5e7eb' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="income" name={t('reports.income')} stroke="#128356" strokeWidth={2} fill="url(#gIncome)" />
                    <Area type="monotone" dataKey="expenses" name={t('reports.expenses')} stroke="#dc2626" strokeWidth={2} fillOpacity={0.08} fill="#dc2626" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader title={t('reports.byMethod')} />
              <div className="h-64 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.byMethod.filter((m) => m.amount > 0)}
                      dataKey="amount"
                      nameKey="method"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {data.byMethod.map((m, i) => (
                        <Cell key={m.method} fill={METHOD_COLORS[i % METHOD_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={{ fontSize: 12, borderRadius: 10 }} />
                    <Legend
                      wrapperStyle={{ fontSize: 11 }}
                      formatter={(v: string) => t(`cashbox.methods.${v}`)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader title={t('reports.byCategory')} />
              <div className="h-56 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.byCategory.map((c) => ({ ...c, name: t(`expenses.cat.${c.category}`) }))} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef0f2" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#90909d' }} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 10.5, fill: '#4b4b54' }} width={80} />
                    <Tooltip formatter={(v: number) => formatMoney(v)} contentStyle={{ fontSize: 12, borderRadius: 10 }} />
                    <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                      {data.byCategory.map((c, i) => (
                        <Cell key={c.category} fill={CAT_COLORS[i % CAT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="space-y-3">
              <Card className="overflow-hidden">
                <CardHeader
                  title={t('reports.expiring')}
                  action={<Badge tone="yellow">{expiring?.length ?? 0}</Badge>}
                />
                {!expiring?.length ? (
                  <Empty title={t('common.empty')} icon="clock" />
                ) : (
                  <ul className="max-h-40 divide-y divide-ink-100 overflow-y-auto">
                    {expiring.slice(0, 10).map((e) => (
                      <li key={e.member.id} className="flex items-center justify-between px-4 py-2 text-2sm">
                        <span className="truncate font-medium text-ink-800">{e.member.fullName}</span>
                        <span className="tabular ml-2 shrink-0 text-ink-500">
                          {e.daysLeft !== null ? `${e.daysLeft} ${t('common.days')}` : `${e.visitsLeft} ${t('common.visits')}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="overflow-hidden">
                <CardHeader
                  title={t('reports.debtors')}
                  subtitle={`${t('reports.debtTotal')}: ${formatMoney(data.debtTotal)}`}
                  action={<Badge tone="red">{debtors?.length ?? 0}</Badge>}
                />
                {!debtors?.length ? (
                  <Empty title={t('reports.noDebtors')} icon="check" />
                ) : (
                  <ul className="max-h-40 divide-y divide-ink-100 overflow-y-auto">
                    {debtors.slice(0, 10).map((e) => (
                      <li key={e.member.id} className="flex items-center justify-between px-4 py-2 text-2sm">
                        <span className="truncate font-medium text-ink-800">{e.member.fullName}</span>
                        <span className="tabular ml-2 shrink-0 font-semibold text-danger-600">
                          {formatMoney(e.debt, { withCurrency: false })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}


