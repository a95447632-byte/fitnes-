import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { membersApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Field, Icon, Input, Modal, Select, Textarea } from '@/shared/ui'
import { normalizePhone } from '@/shared/lib/utils'
import type { Gender, Member } from '@/shared/types'

export interface CreateMemberModalProps {
  open: boolean
  onClose: () => void
  /** Yangi a'zo yaratilganda chaqiriladi — yaratilgan a'zo uzatiladi */
  onSaved: (member: Member) => void
  onError?: (msg: string) => void
  /** Check-in ekranidan ochilganda telefon/ism oldindan to'ldiriladi */
  initialFullName?: string
  initialPhone?: string
}

/** A'zo qo'shish oynasi — A'zolar sahifasi va Check-in ekranida ishlatiladi */
export default function CreateMemberModal({
  open,
  onClose,
  onSaved,
  onError,
  initialFullName = '',
  initialPhone = '',
}: CreateMemberModalProps) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [fullName, setFullName] = useState(initialFullName)
  const [phone, setPhone] = useState(initialPhone)
  const [gender, setGender] = useState<Gender>('male')
  const [birthDate, setBirthDate] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const reset = () => {
    setFullName(initialFullName)
    setPhone(initialPhone)
    setGender('male')
    setBirthDate('')
    setNotes('')
    setErrors({})
  }

  // Oyna har ochilganda skaner/telefon qiymatlari bilan to'ldiriladi
  useEffect(() => {
    if (open) {
      setFullName(initialFullName)
      setPhone(initialPhone)
      setErrors({})
    }
  }, [open, initialFullName, initialPhone])

  const mutation = useMutation({
    mutationFn: (patch: Omit<Member, 'id' | 'createdAt' | 'isActive'>) => membersApi.create(patch, user),
    onSuccess: (member) => {
      onSaved(member)
      reset()
      onClose()
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'duplicate_phone') {
        setErrors({ phone: t('members.duplicatePhone') })
        onError?.(t('members.duplicatePhone'))
      } else if (err instanceof ApiError && err.code === 'invalid_phone') {
        setErrors({ phone: '+998XXXXXXXXX' })
        onError?.(`${t('common.phone')}: +998XXXXXXXXX`)
      } else {
        onError?.(t('common.error'))
      }
    },
  })

  const submit = () => {
    const next: Record<string, string> = {}
    if (fullName.trim().length < 3) next.fullName = t('common.required')
    const normalized = normalizePhone(phone)
    if (!normalized) next.phone = '+998XXXXXXXXX'
    setErrors(next)
    if (Object.keys(next).length) return
    mutation.mutate({
      fullName: fullName.trim(),
      phone: normalized!,
      gender,
      birthDate: birthDate || undefined,
      notes: notes.trim() || undefined,
    })
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title={t('members.new')}
      subtitle={t('app.club')}
      size="md"
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              reset()
              onClose()
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={mutation.isPending} icon={<Icon name="check" />}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={t('common.fullName')} required error={errors.fullName} className="sm:col-span-2">
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('common.exampleFullName')}
            autoFocus
          />
        </Field>
        <Field label={t('common.phone')} required error={errors.phone} hint="+998XXXXXXXXX">
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+998 90 123 45 67"
            inputMode="tel"
            invalid={!!errors.phone}
          />
        </Field>
        <Field label={t('members.card.gender')}>
          <Select value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
            <option value="male">{t('members.card.male')}</option>
            <option value="female">{t('members.card.female')}</option>
          </Select>
        </Field>
        <Field label={t('members.card.birthDate')}>
          <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </Field>
        <Field label={t('members.card.notes')} className="sm:col-span-2">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </div>
    </Modal>
  )
}


