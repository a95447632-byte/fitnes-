import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { salesApi } from '@/api/shop'
import { settingsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Icon, Skeleton, Tabs } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'

export default function SaleReceiptPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const [width, setWidth] = useState<'58' | '80'>('58')

  const { data: sale } = useQuery({
    queryKey: ['sale', id],
    queryFn: () => salesApi.get(id!, user ?? undefined),
    enabled: !!id,
  })
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })

  useEffect(() => {
    if (sale) document.title = `${t('pos.receiptTitle')} № ${sale.number}`
  }, [sale, t])

  if (!sale) {
    return (
      <div className="mx-auto max-w-sm p-6">
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  // Mijoz faqat o'z xaridini ko'radi
  if (user?.role === 'member' && sale.memberId !== user.memberId) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm font-semibold text-ink-800">{t('common.noAccess')}</p>
        <Link to="/my" className="text-2sm font-medium text-brand-600 hover:underline">
          {t('portal.title')}
        </Link>
      </div>
    )
  }

  const statusLabel =
    sale.status === 'voided' ? t('receipt.voided') : sale.status === 'refunded' ? t('receipt.refunded') : null

  return (
    <div className="min-h-screen bg-ink-100 py-6">
      <div className="no-print mx-auto mb-4 flex max-w-sm items-center justify-between gap-2 px-4">
        <Tabs
          value={width}
          onChange={setWidth}
          tabs={[
            { value: '58', label: '58mm' },
            { value: '80', label: '80mm' },
          ]}
        />
        <Button size="sm" onClick={() => window.print()} icon={<Icon name="print" className="h-4 w-4" />}>
          {t('common.print')}
        </Button>
      </div>

      <div
        className={cn('receipt-sheet mx-auto bg-white p-3 shadow-lg', width === '58' ? 'receipt-58' : 'receipt-80')}
        style={{ width: width === '58' ? '58mm' : '80mm', maxWidth: '100%' }}
      >
        <div className="text-center">
          <h1 className="text-2sm font-bold uppercase tracking-wide">{settings?.clubName ?? 'Olymp Fitness'}</h1>
          <p className="text-3xs">{t('pos.receiptTitle')}</p>
          <p className="mt-0.5 text-3xs">Toshkent · +998 71 200 00 00</p>
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-0.5 text-3xs">
          <Row label={t('receipt.number')} value={sale.number} />
          <Row label={t('receipt.date')} value={fmtDateTime(sale.createdAt)} />
          <Row label={t('receipt.member')} value={sale.memberName ?? t('pos.walkIn')} />
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-1 text-3xs">
          {sale.items.map((it) => (
            <div key={it.productId}>
              <p className="truncate font-medium">{it.productName}</p>
              <div className="flex justify-between">
                <span className="opacity-70">
                  {it.quantity} × {formatMoney(it.unitPrice, { withCurrency: false })}
                </span>
                <span className="tabular font-semibold">{formatMoney(it.lineTotal, { withCurrency: false })}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-0.5 text-3xs">
          <Row label={t('pos.subtotal')} value={formatMoney(sale.subtotal)} />
          {sale.discountAmount > 0 && <Row label={t('pos.discount')} value={`− ${formatMoney(sale.discountAmount)}`} />}
          <div className="mt-1 flex justify-between text-xs font-bold">
            <span>{t('common.total')}</span>
            <span>{formatMoney(sale.total)}</span>
          </div>
          {sale.splits.map((s, i) => (
            <Row key={i} label={t(`cashbox.methods.${s.method}`)} value={formatMoney(s.amount)} />
          ))}
        </div>

        {statusLabel && (
          <p className="mt-2 border border-black/50 py-0.5 text-center text-2xs font-bold tracking-widest">{statusLabel}</p>
        )}

        <div className="my-2 border-t border-dashed border-black/40" />

        <p className="text-center text-3xs leading-tight">{settings?.receiptDisclaimer ?? t('receipt.notFiscal')}</p>
        <p className="mt-1 text-center text-3xs">{t('receipt.thanks')}</p>
        <p className="mt-1.5 break-all text-center text-3xs text-black/60">{sale.id}</p>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="shrink-0 opacity-70">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
