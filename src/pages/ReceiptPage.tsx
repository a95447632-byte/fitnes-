import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { cashboxApi, membersApi, settingsApi, tariffsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Icon, Skeleton, Tabs } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const [width, setWidth] = useState<'58' | '80'>('58')

  const { data: payment, isError: paymentError } = useQuery({
    queryKey: ['payment', id],
    queryFn: () => cashboxApi.payment(id!, user!),
    enabled: !!id && !!user,
    retry: false,
  })
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })
  const { data: member } = useQuery({
    queryKey: ['member', payment?.memberId],
    queryFn: () => membersApi.get(payment!.memberId),
    enabled: !!payment,
  })
  const { data: subs } = useQuery({
    queryKey: ['member', payment?.memberId, 'subs'],
    queryFn: () => membersApi.subscriptions(payment!.memberId),
    enabled: !!payment,
  })
  const { data: tariffs } = useQuery({ queryKey: ['tariffs'], queryFn: () => tariffsApi.list() })
  // Kassir nomi — chekni yaratgan foydalanuvchi (har doim "resepshn" emas)
  const isStaff = !!user && user.role !== 'member'
  const { data: staff } = useQuery({
    queryKey: ['users'],
    queryFn: () => settingsApi.users(user ?? undefined),
    enabled: isStaff,
  })

  useEffect(() => {
    if (payment) document.title = `${t('receipt.title')} № ${payment.number}`
  }, [payment, t])

  if (!payment) {
    if (paymentError) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
          <div className="rounded-2xl bg-white p-4 text-ink-300 shadow-card">
            <Icon name="pin" className="h-7 w-7" />
          </div>
          <p className="text-sm font-semibold text-ink-800">{t('common.noAccess')}</p>
        </div>
      )
    }
    return (
      <div className="mx-auto max-w-sm p-6">
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  const sub = (subs ?? []).find((s) => s.id === payment.subscriptionId)
  const tariff = (tariffs ?? []).find((tf) => tf.id === sub?.tariffId)
  const widthMm = width === '58' ? '58mm' : '80mm'

  const statusLabel =
    payment.status === 'voided' ? t('receipt.voided') : payment.status === 'refunded' ? t('receipt.refunded') : null

  return (
    <div className="min-h-screen bg-ink-100 py-6">
      <div className="no-print mx-auto mb-4 flex max-w-sm items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-1.5">
          <span className="text-2xs font-medium text-ink-500">{t('receipt.width')}</span>
          <Tabs
            value={width}
            onChange={setWidth}
            tabs={[
              { value: '58', label: '58mm' },
              { value: '80', label: '80mm' },
            ]}
          />
        </div>
        <Button size="sm" onClick={() => window.print()} icon={<Icon name="print" className="h-4 w-4" />}>
          {t('common.print')}
        </Button>
      </div>

      <div
        className={cn('receipt-sheet mx-auto bg-white p-3 shadow-lg', width === '58' ? 'receipt-58' : 'receipt-80')}
        style={{ width: widthMm, maxWidth: '100%' }}
      >
        <div className="text-center">
          <h1 className="text-2sm font-bold uppercase tracking-wide">{settings?.clubName ?? 'Olymp Fitness'}</h1>
          <p className="text-3xs">{t('receipt.title')}</p>
          <p className="mt-0.5 text-3xs">Toshkent · +998 71 200 00 00</p>
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-0.5 text-3xs">
          <Line label={t('receipt.number')} value={payment.number} />
          <Line label={t('receipt.date')} value={fmtDateTime(payment.createdAt)} />
          <Line label={t('receipt.member')} value={member?.fullName ?? '—'} />
          {member && <Line label={t('common.phone')} value={member.phone} />}
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-0.5 text-3xs">
          {sub && <Line label={t('receipt.tariff')} value={sub.tariffName} />}
          {sub?.startDate && sub.endDate && (
            <Line label={t('receipt.period')} value={`${sub.startDate} — ${sub.endDate}`} />
          )}
          {sub && sub.discountAmount > 0 && (
            <Line label={t('receipt.discount')} value={`− ${formatMoney(sub.discountAmount)}`} />
          )}
          {sub && <Line label={t('receipt.total')} value={formatMoney(sub.totalPrice)} />}
        </div>

        <div className="my-2 border-t border-dashed border-black/40" />

        <div className="space-y-0.5 text-3xs">
          {payment.splits.map((s, i) => (
            <Line key={i} label={t(`cashbox.methods.${s.method}`)} value={formatMoney(s.amount)} />
          ))}
          <div className="mt-1 flex justify-between text-xs font-bold">
            <span>{t('receipt.paid')}</span>
            <span>{formatMoney(payment.amount)}</span>
          </div>
          {sub && sub.totalPrice > sub.paidAmount && (
            <Line label={t('receipt.debt')} value={formatMoney(sub.totalPrice - sub.paidAmount)} />
          )}
          <Line
            label={t('receipt.cashier')}
            value={staff?.find((u) => u.id === payment.createdBy)?.fullName ?? t('roles.reception')}
          />
        </div>

        {statusLabel && (
          <p className="mt-2 border border-black/50 py-0.5 text-center text-2xs font-bold tracking-widest">{statusLabel}</p>
        )}

        <div className="my-2 border-t border-dashed border-black/40" />

        <p className="text-center text-3xs leading-tight">{settings?.receiptDisclaimer ?? t('receipt.notFiscal')}</p>
        <p className="mt-1 text-center text-3xs">{t('receipt.thanks')}</p>
        <p className="mt-1.5 break-all text-center text-3xs text-black/60">{payment.id}</p>
      </div>

      {tariff && (
        <p className="no-print mx-auto mt-3 max-w-sm px-4 text-center text-2xs text-ink-400">
          {tariff.name} · {tariff.durationDays ? `${tariff.durationDays} kun` : ''}
          {tariff.visitsLimit ? ` · ${tariff.visitsLimit} tashrif` : ''}
        </p>
      )}
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="shrink-0 opacity-70">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}


