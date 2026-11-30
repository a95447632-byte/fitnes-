import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { membersApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Card, Field, Input, Select, Textarea } from '@/shared/ui'
import { ageYears, fmtDateTime } from '@/shared/lib/date'
import TrainerAssignBlock from '@/features/members/TrainerAssignBlock'
import type { Gender, Member } from '@/shared/types'

/** A'zo kartochkasining "Ma'lumot" tabi — shaxsiy ma'lumot + trener biriktirish */
export default function InfoTab({
  member,
  onSaved,
  onError,
}: {
  member: Member
  onSaved: () => void
  onError: (m: string) => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [fullName, setFullName] = useState(member.fullName)
  const [phone, setPhone] = useState(member.phone)
  const [gender, setGender] = useState<Gender>(member.gender)
  const [birthDate, setBirthDate] = useState(member.birthDate ?? '')
  const [notes, setNotes] = useState(member.notes ?? '')

  const mutation = useMutation({
    mutationFn: () =>
      membersApi.update(
        member.id,
        { fullName, phone, gender, birthDate: birthDate || undefined, notes: notes || undefined },
        user,
      ),
    onSuccess: onSaved,
    onError: (e) => onError(e instanceof ApiError ? e.message : t('common.error')),
  })

  const age = ageYears(birthDate)

  return (
    <Card className="p-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={t('common.fullName')}>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label={t('common.phone')} hint={t('common.phoneHint')}>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
        </Field>
        <Field label={t('members.card.gender')}>
          <Select value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
            <option value="male">{t('members.card.male')}</option>
            <option value="female">{t('members.card.female')}</option>
          </Select>
        </Field>
        <Field label={t('members.card.birthDate')} hint={age !== null ? t('members.card.age', { age }) : undefined}>
          <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </Field>
        <Field label={t('members.card.registered')}>
          <Input value={fmtDateTime(member.createdAt)} disabled />
        </Field>
        <Field label={t('members.card.notes')} className="sm:col-span-2">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </Field>
      </div>

      <TrainerAssignBlock member={member} onDone={onSaved} />

      <div className="mt-3 flex justify-end">
        <Button onClick={() => mutation.mutate()} loading={mutation.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </Card>
  )
}
