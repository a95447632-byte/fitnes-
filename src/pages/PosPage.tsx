import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productsApi, salesApi } from '@/api/shop'
import type { CartLine } from '@/api/shop'
import { membersApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { can } from '@/shared/lib/permissions'
import { Badge, Button, Card, Empty, Field, Icon, Input, Modal, Select, Skeleton, Tabs, Textarea } from '@/shared/ui'
import { PageHeader, StatCard } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'
import type { PaymentMethod, Product, ProductCategory } from '@/shared/types'

const CATS: Array<ProductCategory | 'all'> = ['all', 'supplement', 'drink', 'food', 'gear', 'apparel', 'accessory', 'other']

export default function PosPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)

  const [cat, setCat] = useState<ProductCategory | 'all'>('all')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [memberId, setMemberId] = useState<string>('')
  const [memberQuery, setMemberQuery] = useState('')
  const [discount, setDiscount] = useState(0)
  const [payMode, setPayMode] = useState<'exact' | 'mixed'>('exact')
  const [m1, setM1] = useState<PaymentMethod>('cash')
  const [m2, setM2] = useState<PaymentMethod>('terminal')
  const [amount2, setAmount2] = useState(0)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [voidTarget, setVoidTarget] = useState<string | null>(null)
  const [voidReason, setVoidReason] = useState('')

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
  })
  const { data: stats } = useQuery({ queryKey: ['pos', 'stats'], queryFn: () => salesApi.stats() })
  const { data: sales } = useQuery({ queryKey: ['productSales'], queryFn: () => salesApi.list(user) })
  const { data: members } = useQuery({ queryKey: ['members'], queryFn: () => membersApi.list(user) })

  const filtered = useMemo(() => {
    let list = products ?? []
    if (cat !== 'all') list = list.filter((p) => p.category === cat)
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q))
    return list
  }, [products, cat, search])

  const cartLines: CartLine[] = Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([productId, quantity]) => ({ productId, quantity }))

  const cartDetail = cartLines
    .map((line) => {
      const p = (products ?? []).find((x) => x.id === line.productId)
      return p ? { product: p, quantity: line.quantity } : null
    })
    .filter(Boolean) as Array<{ product: Product; quantity: number }>

  const subtotal = cartDetail.reduce((s, l) => s + l.product.price * l.quantity, 0)
  const total = Math.max(0, subtotal - discount)
  const cartCount = cartDetail.reduce((s, l) => s + l.quantity, 0)

  const memberResults = useMemo(() => {
    const q = memberQuery.trim().toLowerCase()
    if (!q) return []
    return (members ?? [])
      .filter((m) => m.member.fullName.toLowerCase().includes(q) || m.member.phone.includes(q))
      .slice(0, 5)
  }, [members, memberQuery])

  const selectedMember = (members ?? []).find((m) => m.member.id === memberId)?.member

  const add = (p: Product) => {
    const cur = cart[p.id] ?? 0
    if (cur + 1 > p.stock) {
      pushToast('error', `${p.name}: ${t('pos.onlyLeft')} ${p.stock}`)
      return
    }
    setCart({ ...cart, [p.id]: cur + 1 })
  }
  const sub = (p: Product) => {
    const cur = cart[p.id] ?? 0
    const next = Math.max(0, cur - 1)
    const copy = { ...cart }
    if (next === 0) delete copy[p.id]
    else copy[p.id] = next
    setCart(copy)
  }
  const setQty = (p: Product, q: number) => {
    const clamped = Math.max(0, Math.min(q, p.stock))
    const copy = { ...cart }
    if (clamped === 0) delete copy[p.id]
    else copy[p.id] = clamped
    setCart(copy)
  }

  const checkout = useMutation({
    mutationFn: () => {
      const splits =
        payMode === 'exact'
          ? [{ method: m1, amount: total }]
          : [
              { method: m1, amount: Math.max(0, total - amount2) },
              { method: m2, amount: Math.min(amount2, total) },
            ].filter((s) => s.amount > 0)
      return salesApi.checkout(
        { lines: cartLines, memberId: memberId || undefined, discountAmount: discount, splits },
        user,
      )
    },
    onSuccess: (sale) => {
      void qc.invalidateQueries({ queryKey: ['productSales'] })
      void qc.invalidateQueries({ queryKey: ['products'] })
      void qc.invalidateQueries({ queryKey: ['pos'] })
      pushToast('success', `${t('pos.saleDone')} № ${sale.number}`)
      setCart({})
      setDiscount(0)
      setMemberId('')
      setMemberQuery('')
      setAmount2(0)
      setPayMode('exact')
      setCheckoutOpen(false)
      window.open(`/print/sale/${sale.id}`, '_blank')
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const voidSale = useMutation({
    mutationFn: () => salesApi.voidSale(voidTarget!, voidReason, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['productSales'] })
      void qc.invalidateQueries({ queryKey: ['products'] })
      pushToast('info', t('pos.voided'))
      setVoidTarget(null)
      setVoidReason('')
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={t('navGroup.sales')}
        icon={<Icon name="receipt" className="h-5 w-5" />}
        title={t('pos.title')}
        subtitle={t('pos.subtitle')}
        actions={
          <>
            <Button variant="outline" onClick={() => setHistoryOpen(true)} icon={<Icon name="receipt" className="h-4 w-4" />}>
              {t('pos.history')}
            </Button>
            {can(user, 'settings.manage') && (
              <Link to="/settings">
                <Button variant="outline" icon={<Icon name="settings" className="h-4 w-4" />}>
                  {t('pos.manage')}
                </Button>
              </Link>
            )}
          </>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('pos.todayTotal')} value={formatMoney(stats?.todayTotal ?? 0, { withCurrency: false })} sub={t('common.currency')} tone="green" icon={<Icon name="money" className="h-4 w-4" />} />
        <StatCard label={t('pos.todayCount')} value={String(stats?.todayCount ?? 0)} icon={<Icon name="receipt" className="h-4 w-4" />} />
        <StatCard label={t('pos.todayProfit')} value={formatMoney(stats?.todayProfit ?? 0, { withCurrency: false })} sub={t('common.currency')} tone="brand" icon={<Icon name="chart" className="h-4 w-4" />} />
        <StatCard label={t('pos.lowStock')} value={String(stats?.lowStock.length ?? 0)} tone={(stats?.lowStock.length ?? 0) > 0 ? 'amber' : 'default'} icon={<Icon name="warning" className="h-4 w-4" />} />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_22rem]">
        {/* ---------- products ---------- */}
        <div className="space-y-3">
          <Card className="p-3">
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('pos.searchProduct')}
                className="pl-9"
              />
            </div>
            <Tabs
              className="mt-2.5"
              value={cat}
              onChange={setCat}
              tabs={CATS.map((c) => ({
                value: c,
                label: c === 'all' ? t('common.all') : t(`pos.cat.${c}`),
              }))}
            />
          </Card>

          {isLoading ? (
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-28 w-full" />
              ))}
            </div>
          ) : !filtered.length ? (
            <Card>
              <Empty title={t('pos.noProducts')} icon="receipt" />
            </Card>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((p) => {
                const inCart = cart[p.id] ?? 0
                const out = p.stock <= 0
                const low = p.stock > 0 && p.stock <= p.lowStockAt
                return (
                  <Card
                    key={p.id}
                    className={cn(
                      'flex flex-col justify-between p-3 transition',
                      out && 'opacity-55',
                      inCart > 0 && 'ring-2 ring-brand-400',
                    )}
                  >
                    {low && !out && (
                      <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-400 to-transparent" />
                    )}
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <p className="line-clamp-2 text-2sm font-semibold leading-snug text-ink-900 transition-colors group-hover:text-brand-800">
                          {p.name}
                        </p>
                        {out ? (
                          <Badge tone="red">{t('pos.outOfStock')}</Badge>
                        ) : low ? (
                          <Badge tone="yellow">{p.stock}</Badge>
                        ) : (
                          <Badge tone="gray">{p.stock}</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-3xs uppercase tracking-wide text-ink-400">{t(`pos.cat.${p.category}`)}</p>
                      <p className="tabular mt-1.5 text-[15px] font-bold text-brand-700">
                        {formatMoney(p.price, { withCurrency: false })}
                        <span className="ml-1 text-3xs font-medium text-ink-400">{t('common.currency')}</span>
                      </p>
                    </div>

                    {inCart > 0 ? (
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          onClick={() => sub(p)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-200 text-ink-600 hover:bg-ink-50"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          value={inCart}
                          onChange={(e) => setQty(p, Number(e.target.value))}
                          className="h-8 w-12 rounded-lg border border-ink-200 text-center text-2sm font-bold tabular"
                        />
                        <button
                          onClick={() => add(p)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-200 text-ink-600 hover:bg-ink-50"
                        >
                          +
                        </button>
                        <span className="tabular ml-auto text-2xs font-semibold text-ink-700">
                          {formatMoney(p.price * inCart, { withCurrency: false })}
                        </span>
                      </div>
                    ) : (
                      <Button size="sm" className="mt-2 w-full" disabled={out} onClick={() => add(p)} icon={<Icon name="plus" className="h-3.5 w-3.5" />}>
                        {t('pos.add')}
                      </Button>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* ---------- cart ---------- */}
        <Card className="flex h-fit flex-col lg:sticky lg:top-16">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-2.5">
            <h3 className="text-2sm font-semibold text-ink-900">{t('pos.cart')}</h3>
            <Badge tone="brand">
              {cartCount} {t('pos.items')}
            </Badge>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {!cartDetail.length ? (
              <Empty title={t('pos.cartEmpty')} hint={t('pos.cartEmptyHint')} icon="receipt" />
            ) : (
              <ul className="divide-y divide-ink-100">
                {cartDetail.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center gap-2 px-3.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-2sm font-medium text-ink-800">{product.name}</p>
                      <p className="tabular text-2xs text-ink-500">
                        {quantity} × {formatMoney(product.price, { withCurrency: false })}
                      </p>
                    </div>
                    <span className="tabular text-xs font-bold text-ink-900">
                      {formatMoney(product.price * quantity, { withCurrency: false })}
                    </span>
                    <button
                      onClick={() => setQty(product, 0)}
                      className="rounded-lg p-1 text-ink-300 hover:bg-danger-50 hover:text-danger-600"
                    >
                      <Icon name="x" className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-ink-100 p-3.5">
            {/* mijoz tanlash */}
            <div className="relative">
              {selectedMember ? (
                <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-2.5 py-2 ring-1 ring-brand-200">
                  <Icon name="users" className="h-4 w-4 shrink-0 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-brand-900">{selectedMember.fullName}</p>
                    <p className="truncate text-3xs text-brand-600">{selectedMember.phone}</p>
                  </div>
                  <button
                    onClick={() => {
                      setMemberId('')
                      setMemberQuery('')
                    }}
                    className="rounded p-1 text-brand-500 hover:bg-brand-100"
                  >
                    <Icon name="x" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <Icon name="users" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                  <Input
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder={t('pos.memberOptional')}
                    className="pl-9"
                  />
                  {!!memberResults.length && (
                    <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-ink-200 bg-white shadow-pop">
                      {memberResults.map((m) => (
                        <button
                          key={m.member.id}
                          onClick={() => {
                            setMemberId(m.member.id)
                            setMemberQuery('')
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-brand-50"
                        >
                          <span className="truncate text-2sm font-medium text-ink-800">{m.member.fullName}</span>
                          <span className="ml-2 shrink-0 text-2xs text-ink-400">{m.member.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <Field label={t('pos.discount')}>
              <Input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Math.min(Number(e.target.value), subtotal)))}
                placeholder="0"
              />
            </Field>

            <dl className="space-y-1 border-t border-ink-100 pt-2 text-2sm">
              <div className="flex justify-between text-ink-500">
                <dt>{t('pos.subtotal')}</dt>
                <dd className="tabular">{formatMoney(subtotal, { withCurrency: false })}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-warning-600">
                  <dt>{t('pos.discount')}</dt>
                  <dd className="tabular">− {formatMoney(discount, { withCurrency: false })}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-ink-100 pt-1 text-[15px] font-bold text-ink-900">
                <dt>{t('common.total')}</dt>
                <dd className="tabular">{formatMoney(total)}</dd>
              </div>
            </dl>

            <Button
              className="w-full"
              size="lg"
              disabled={!cartDetail.length}
              onClick={() => setCheckoutOpen(true)}
              icon={<Icon name="check" className="h-4 w-4" />}
            >
              {t('pos.checkout')}
            </Button>
          </div>
        </Card>
      </div>

      {/* ---------- checkout modal ---------- */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={t('pos.payment')}
        subtitle={`${cartCount} ${t('pos.items')} · ${formatMoney(total)}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckoutOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => checkout.mutate()} loading={checkout.isPending} icon={<Icon name="check" className="h-4 w-4" />}>
              {t('pos.confirmSale')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-xl bg-brand-50 px-3 py-2.5 text-center ring-1 ring-brand-100">
            <p className="text-2xs uppercase tracking-wide text-brand-600">{t('common.total')}</p>
            <p className="tabular text-2xl font-bold text-brand-800">{formatMoney(total)}</p>
            {selectedMember && <p className="mt-0.5 text-2xs text-brand-700">{selectedMember.fullName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['exact', 'mixed'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setPayMode(mode)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-2sm font-medium transition',
                  payMode === mode
                    ? 'border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-brand-200'
                    : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50',
                )}
              >
                {mode === 'exact' ? t('pos.oneMethod') : t('pos.mixed')}
              </button>
            ))}
          </div>

          <Field label={t('subscriptions.paymentMethod')}>
            <Select value={m1} onChange={(e) => setM1(e.target.value as PaymentMethod)}>
              <option value="cash">{t('subscriptions.cash')}</option>
              <option value="terminal">{t('subscriptions.terminal')}</option>
              <option value="p2p">{t('subscriptions.p2p')}</option>
            </Select>
          </Field>

          {payMode === 'mixed' && (
            <>
              <Field label={t('pos.secondMethod')}>
                <Select value={m2} onChange={(e) => setM2(e.target.value as PaymentMethod)}>
                  <option value="terminal">{t('subscriptions.terminal')}</option>
                  <option value="cash">{t('subscriptions.cash')}</option>
                  <option value="p2p">{t('subscriptions.p2p')}</option>
                </Select>
              </Field>
              <Field label={t('pos.secondAmount')}>
                <Input
                  type="number"
                  value={amount2}
                  onChange={(e) => setAmount2(Math.max(0, Math.min(Number(e.target.value), total)))}
                />
              </Field>
              <div className="flex justify-between rounded-lg bg-ink-50 px-3 py-2 text-xs">
                <span className="text-ink-500">{t('subscriptions.cash')} / {t('subscriptions.terminal')}</span>
                <span className="tabular font-semibold text-ink-800">
                  {formatMoney(Math.max(0, total - amount2), { withCurrency: false })} +{' '}
                  {formatMoney(Math.min(amount2, total), { withCurrency: false })}
                </span>
              </div>
            </>
          )}

          <p className="text-2xs text-ink-400">{t('pos.stockNote')}</p>
        </div>
      </Modal>

      {/* ---------- history ---------- */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={t('pos.history')}
        size="lg"
        footer={
          <Button variant="ghost" onClick={() => setHistoryOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        {!sales?.length ? (
          <Empty title={t('common.empty')} icon="receipt" />
        ) : (
          <ul className="divide-y divide-ink-100">
            {sales.slice(0, 40).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-2sm font-semibold text-ink-900">
                    № {s.number} · {s.memberName ?? t('pos.walkIn')}
                  </p>
                  <p className="text-2xs text-ink-500">
                    {fmtDateTime(s.createdAt)} · {s.items.length} {t('pos.items')}
                  </p>
                </div>
                <span className="tabular text-2sm font-bold text-ink-900">{formatMoney(s.total)}</span>
                <Badge tone={s.status === 'paid' ? 'green' : 'red'}>
                  {t(`pos.saleStatus.${s.status}`)}
                </Badge>
                {s.status === 'paid' && can(user, 'settings.manage') && (
                  <button
                    onClick={() => setVoidTarget(s.id)}
                    className="rounded-lg border border-danger-200 px-2 py-1 text-2xs font-medium text-danger-600 hover:bg-danger-50"
                  >
                    {t('pos.void')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {/* ---------- void ---------- */}
      <Modal
        open={!!voidTarget}
        onClose={() => setVoidTarget(null)}
        title={t('pos.void')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setVoidTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => voidSale.mutate()}
              loading={voidSale.isPending}
              disabled={!voidReason.trim()}
            >
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={t('common.reason')} required>
            <Textarea value={voidReason} onChange={(e) => setVoidReason(e.target.value)} rows={3} autoFocus />
          </Field>
          <p className="text-2xs text-ink-400">{t('pos.voidNote')}</p>
        </div>
      </Modal>
    </div>
  )
}


