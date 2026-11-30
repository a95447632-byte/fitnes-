import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { cashboxApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Field, Input, Modal, Select } from '@/shared/ui'
import { formatMoney } from '@/shared/lib/date'
import type { Member, PaymentMethod } from '@/shared/types'

/** Qarz/to'lov qabul qilish oynasi */
export default function PaymentModal({
  open,
  onClose,
  member,
  debtTotal,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  member: Member
  debtTotal: number
  onSaved: () => void
}) {
  const user = useAuthStore((s) => s.user)!
  const { t } = useTranslation()
  const [amount, setAmount] = useState(debtTotal)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [kind, setKind] = useState<'debt' | 'other'>('debt')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () =>
      cashboxApi.addPayment({ memberId: member.id, amount, method, kind, comment: undefined }, user),
    onSuccess: () => {
      onSaved()
      onClose()
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('members.card.pay')}
      subtitle={`${member.fullName} · ${t('subscriptions.debt')}: ${formatMoney(debtTotal)}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => {
              if (amount <= 0) return setError(t('common.required'))
              mutation.mutate()
            }}
            loading={mutation.isPending}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('common.amount')} required>
          <Input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </Field>
        <Field label={t('subscriptions.paymentMethod')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="cash">{t('subscriptions.cash')}</option>
            <option value="terminal">{t('subscriptions.terminal')}</option>
            <option value="p2p">{t('subscriptions.p2p')}</option>
          </Select>
        </Field>
        <Field label={t('receipt.title')}>
          <Select value={kind} onChange={(e) => setKind(e.target.value as 'debt' | 'other')}>
            <option value="debt">{t('subscriptions.debt')}</option>
            <option value="other">{t('common.allData')}</option>
          </Select>
        </Field>
        {error && <p className="text-xs text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}
