import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { portalApi } from '@/api/portal'
import { membersApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Button, Card, CardHeader, Field, Icon, Input, Skeleton } from '@/shared/ui'
import { MemberAvatar, PageHeader } from '@/shared/ui/PageHeader'
import { ageYears, fmtDate } from '@/shared/lib/date'

export default function PortalProfilePage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)

  const { data: member, isLoading } = useQuery({
    queryKey: ['portal', 'member', user.memberId],
    queryFn: () => membersApi.get(user.memberId!),
    enabled: !!user.memberId,
  })

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (member && !loaded) {
      setFullName(member.fullName)
      setPhone(member.phone)
      setLoaded(true)
    }
  }, [member, loaded])

  const save = useMutation({
    mutationFn: () => portalApi.updateProfile(user, { fullName, phone }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['portal'] })
      pushToast('success', t('portal.saved'))
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'duplicate_phone') pushToast('error', t('members.duplicatePhone'))
      else if (e instanceof ApiError && e.code === 'invalid_phone') pushToast('error', '+998XXXXXXXXX')
      else pushToast('error', t('common.error'))
    },
  })

  // ---- parol
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)

  const changePw = useMutation({
    mutationFn: () => portalApi.changePassword(user, current, next),
    onSuccess: () => {
      pushToast('success', t('portal.passwordChanged'))
      setCurrent('')
      setNext('')
      setConfirm('')
      setPwError(null)
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'wrong_password') setPwError(t('portal.passwordWrong'))
      else if (e instanceof ApiError && e.code === 'weak_password') setPwError(t('portal.passwordShort'))
      else setPwError(t('common.error'))
    },
  })

  const submitPw = () => {
    setPwError(null)
    if (next.length < 8) return setPwError(t('portal.passwordShort'))
    if (next !== confirm) return setPwError(t('portal.passwordMismatch'))
    changePw.mutate()
  }

  if (isLoading || !member) return <div className="mx-auto max-w-2xl"><Skeleton className="h-64 w-full" /></div>

  const age = ageYears(member.birthDate)

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('portal.profileTitle')} subtitle={user.login} />

      <Card className="mb-3 p-4">
        <div className="flex items-center gap-3">
          <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} size={56} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-ink-900">{member.fullName}</p>
            <p className="tabular truncate text-2sm text-ink-500">{member.phone}</p>
            <p className="mt-0.5 text-2xs text-ink-400">
              {t('portal.memberSince')}: {fmtDate(member.createdAt)}
              {age !== null ? ` · ${age}` : ''}
            </p>
          </div>
        </div>
      </Card>

      {/* Ma'lumotlarni tahrirlash */}
      <Card className="mb-3 p-4">
        <CardHeader title={t('portal.profileData')} className="-mx-4 -mt-4 mb-3 rounded-t-2xl" />
        <div className="grid gap-3">
          <Field label={t('common.fullName')}>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label={t('common.phone')} hint="+998XXXXXXXXX">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          </Field>
          <p className="text-2xs text-ink-400">{t('portal.readOnlyNote')}</p>
          <div className="flex justify-end">
            <Button onClick={() => save.mutate()} loading={save.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Parol */}
      <Card className="p-4">
        <CardHeader title={t('portal.changePassword')} className="-mx-4 -mt-4 mb-3 rounded-t-2xl" />
        <div className="grid gap-3">
          <Field label={t('portal.currentPassword')} required>
            <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label={t('portal.newPassword')} required hint={t('common.minChars')}>
            <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label={t('portal.confirmPassword')} required error={pwError ?? undefined}>
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              invalid={!!pwError}
            />
          </Field>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={submitPw}
              loading={changePw.isPending}
              disabled={!current || !next || !confirm}
              icon={<Icon name="pin" className="h-4 w-4" />}
            >
              {t('portal.changePassword')}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

