import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productsApi } from '@/api/shop'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, CardHeader, Empty, Field, Icon, Input, Modal, Select, Skeleton } from '@/shared/ui'
import { formatMoney } from '@/shared/lib/date'
import type { Product, ProductCategory } from '@/shared/types'

const CATS: ProductCategory[] = ['supplement', 'drink', 'food', 'gear', 'apparel', 'accessory', 'other']

export default function ProductsTab() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [restock, setRestock] = useState<Product | null>(null)
  const [restockQty, setRestockQty] = useState(10)

  const { data, isLoading } = useQuery({ queryKey: ['products', 'all'], queryFn: () => productsApi.list(true) })

  const toggle = useMutation({
    mutationFn: (p: Product) => productsApi.update(p.id, { isActive: !p.isActive }, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['products'] })
      pushToast('success', t('common.saved'))
    },
  })

  const lowCount = (data ?? []).filter((p) => p.isActive && p.stock <= p.lowStockAt).length

  return (
    <div className="space-y-3">
      {lowCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-warning-50 px-3.5 py-2.5 text-2sm text-warning-800 ring-1 ring-warning-200/70">
          <Icon name="warning" className="h-4 w-4 shrink-0" />
          {t('pos.lowStock')}: <b>{lowCount}</b>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title={t('pos.manage')}
          subtitle={t('pos.subtitle')}
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null)
                setOpen(true)
              }}
              icon={<Icon name="plus" className="h-3.5 w-3.5" />}
            >
              {t('common.add')}
            </Button>
          }
        />
        {isLoading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !data?.length ? (
          <Empty title={t('pos.noProducts')} icon="receipt" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50/60 text-2xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-2 font-semibold">{t('common.name')}</th>
                  <th className="px-3 py-2 font-semibold">{t('pos.cat.all')}</th>
                  <th className="px-3 py-2 font-semibold text-right">{t('common.amount')}</th>
                  <th className="px-3 py-2 font-semibold text-right">{t('pos.subtotal')}</th>
                  <th className="px-3 py-2 font-semibold text-center">{t('pos.lowStock')}</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {(data ?? []).map((p) => (
                  <tr key={p.id} className={p.isActive ? '' : 'bg-ink-50/50 opacity-60'}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink-900">{p.name}</p>
                      <p className="font-mono text-3xs text-ink-400">{p.sku ?? '—'}</p>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-ink-600">{t(`pos.cat.${p.category}`)}</td>
                    <td className="tabular px-3 py-2.5 text-right text-2sm font-semibold text-ink-900">
                      {formatMoney(p.price, { withCurrency: false })}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-xs text-ink-500">
                      {formatMoney(p.cost, { withCurrency: false })}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {p.stock <= 0 ? (
                        <Badge tone="red">0</Badge>
                      ) : p.stock <= p.lowStockAt ? (
                        <Badge tone="yellow">{p.stock}</Badge>
                      ) : (
                        <Badge tone="green">{p.stock}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => { setRestockQty(10); setRestock(p) }}
                          className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 hover:bg-ink-50"
                        >
                          + {t('pos.add')}
                        </button>
                        <button
                          onClick={() => {
                            setEditing(p)
                            setOpen(true)
                          }}
                          className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 hover:bg-ink-50"
                        >
                          {t('common.edit')}
                        </button>
                        <button
                          onClick={() => toggle.mutate(p)}
                          className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 hover:bg-ink-50"
                        >
                          {p.isActive ? t('tariffs.deactivate') : t('tariffs.activate')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ProductModal
        key={editing?.id ?? 'new'}
        open={open}
        product={editing}
        onClose={() => {
          setOpen(false)
          setEditing(null)
        }}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['products'] })
          pushToast('success', t('common.saved'))
        }}
        onError={(m) => pushToast('error', m)}
      />

      <Modal
        open={!!restock}
        onClose={() => setRestock(null)}
        title={`${t('pos.add')}: ${restock?.name ?? ''}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRestock(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={async () => {
                if (!restock || restockQty <= 0) return
                try {
                  await productsApi.restock(restock.id, restockQty, user)
                  void qc.invalidateQueries({ queryKey: ['products'] })
                  pushToast('success', t('common.saved'))
                  setRestock(null)
                } catch (e) {
                  pushToast('error', e instanceof Error ? e.message : t('common.error'))
                }
              }}
              disabled={restockQty <= 0}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Field label={t('pos.items')} required>
          <Input
            type="number"
            value={restockQty}
            min={1}
            onChange={(e) => setRestockQty(Number(e.target.value))}
            autoFocus
          />
        </Field>
      </Modal>
    </div>
  )
}

function ProductModal({
  open,
  product,
  onClose,
  onSaved,
  onError,
}: {
  open: boolean
  product: Product | null
  onClose: () => void
  onSaved: () => void
  onError: (m: string) => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [name, setName] = useState(product?.name ?? '')
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'supplement')
  const [price, setPrice] = useState(String(product?.price ?? 0))
  const [cost, setCost] = useState(String(product?.cost ?? 0))
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [lowStockAt, setLowStockAt] = useState(String(product?.lowStockAt ?? 3))
  const [sku, setSku] = useState(product?.sku ?? '')

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        category,
        price: Number(price),
        cost: Number(cost),
        stock: Number(stock),
        lowStockAt: Number(lowStockAt),
        sku: sku || undefined,
      }
      return product
        ? productsApi.update(product.id, payload, user)
        : productsApi.create(payload, user)
    },
    onSuccess: () => {
      onSaved()
      onClose()
    },
    onError: (e: Error) => onError(e.message),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? t('common.edit') : t('common.add')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!name.trim()}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('common.name')} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Whey Protein 2kg" />
        </Field>
        <Field label={t('pos.cat.all')}>
          <Select value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
            {CATS.map((c) => (
              <option key={c} value={c}>
                {t(`pos.cat.${c}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('common.amount')}>
            <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={t('pos.subtotal')}>
            <Input type="number" value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('pos.items')}>
            <Input type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
          </Field>
          <Field label={t('pos.lowStock')}>
            <Input type="number" value={lowStockAt} onChange={(e) => setLowStockAt(e.target.value)} />
          </Field>
        </div>
        <Field label="SKU">
          <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SUP-001" />
        </Field>
      </div>
    </Modal>
  )
}

