import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { portalAccessApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Field, Icon, Input, Modal } from '@/shared/ui'
import { cn } from '@/shared/lib/utils'
import type { Member } from '@/shared/types'

/** A'zo kartochkasida: mijoz kabinetiga kirish huquqini boshqarish */
export default function PortalAccessCard({ member }: { member: Member }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [grantOpen, setGrantOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { data: account } = useQuery({
    queryKey: ['portalAccount', member.id],
    queryFn: () => portalAccessApi.get(member.id),
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ['portalAccount', member.id] })

  const create = useMutation({
    mutationFn: () => portalAccessApi.create(member.id, login, password, user),
    onSuccess: () => {
      invalidate()
      pushToast('success', t('members.card.portalGranted'))
      setGrantOpen(false)
      setLogin('')
      setPassword('')
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'duplicate_login') setError(t('members.card.portalLoginTaken'))
      else if (e instanceof ApiError && e.code === 'portal_exists') setError(t('members.card.portalExists'))
      else if (e instanceof ApiError && e.code === 'weak_password') setError(t('portal.passwordShort'))
      else if (e instanceof ApiError && e.code === 'invalid_login') setError('Login: a-z, 0-9, . _ -')
      else setError(t('common.error'))
    },
  })

  const resetPw = useMutation({
    mutationFn: () => portalAccessApi.resetPassword(member.id, password, user),
    onSuccess: () => {
      pushToast('success', t('portal.passwordChanged'))
      setResetOpen(false)
      setPassword('')
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t('common.error')),
  })

  const toggle = useMutation({
    mutationFn: (active: boolean) => portalAccessApi.setActive(member.id, active, user),
    onSuccess: invalidate,
    onError: (e) => pushToast('error', e instanceof ApiError ? e.message : t('common.error')),
  })

  const remove = useMutation({
    mutationFn: () => portalAccessApi.remove(member.id, user),
    onSuccess: () => {
      invalidate()
      pushToast('info', t('members.card.portalRevoked'))
    },
  })

  const openGrant = () => {
    setError(null)
    setLogin(portalAccessApi.suggestLogin(member))
    setPassword('')
    setGrantOpen(true)
  }

  return (
    <>
      <div className="rounded-2xl border border-ink-200/80 bg-white p-4 shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
              {t('members.card.portalAccess')}
            </p>
            {account ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-2sm font-semibold text-ink-900">{account.login}</span>
                <Badge tone={account.isActive ? 'green' : 'gray'}>
                  {account.isActive ? t('members.card.portalActive') : t('members.card.portalDisable')}
                </Badge>
              </div>
            ) : (
              <p className="mt-1 text-2sm text-ink-500">{t('members.card.portalNone')}</p>
            )}
          </div>
          <span className={cn('rounded-lg p-1.5', account ? 'bg-success-50 text-success-600' : 'bg-ink-100 text-ink-400')}>
            <Icon name="pin" className="h-4 w-4" />
          </span>
        </div>

        {!account ? (
          <>
            <p className="mt-2 text-2xs text-ink-400">{t('members.card.portalGrantHint')}</p>
            <Button size="sm" className="mt-2.5 w-full" onClick={openGrant} icon={<Icon name="plus" className="h-3.5 w-3.5" />}>
              {t('members.card.portalGrant')}
            </Button>
          </>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setError(null)
                setPassword('')
                setResetOpen(true)
              }}
              icon={<Icon name="pin" className="h-3.5 w-3.5" />}
            >
              {t('members.card.portalResetPassword')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => toggle.mutate(!account.isActive)}
              loading={toggle.isPending}
            >
              {account.isActive ? t('members.card.portalDisable') : t('members.card.portalEnable')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-danger-600 hover:bg-danger-50"
              onClick={() => remove.mutate()}
              loading={remove.isPending}
            >
              {t('members.card.portalRemove')}
            </Button>
          </div>
        )}
      </div>

      {/* Kabinet yaratish */}
      <Modal
        open={grantOpen}
        onClose={() => setGrantOpen(false)}
        title={t('members.card.portalGrantTitle')}
        subtitle={member.fullName}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setGrantOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                setError(null)
                create.mutate()
              }}
              loading={create.isPending}
              disabled={!login.trim() || password.length < 8}
            >
              {t('members.card.portalGrant')}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <div className="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-2xs text-brand-800 ring-1 ring-brand-100">
            <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t('members.card.portalGrantHint')}</span>
          </div>
          <Field label={t('members.card.portalLogin')} required hint={t('members.card.portalLoginHint')} error={error ?? undefined}>
            <Input
              value={login}
              onChange={(e) => {
                setLogin(e.target.value)
                setError(null)
              }}
              placeholder="901234567"
              autoFocus
            />
          </Field>
          <Field label={t('members.card.portalPassword')} required hint={t('common.minChars')}>
            <Input value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
      </Modal>

      {/* Parolni yangilash */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t('members.card.portalResetPassword')}
        subtitle={account?.login}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => {
                setError(null)
                resetPw.mutate()
              }}
              loading={resetPw.isPending}
              disabled={password.length < 8}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Field label={t('members.card.portalNewPassword')} required hint={t('common.minChars')} error={error ?? undefined}>
          <Input value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </Field>
      </Modal>
    </>
  )
}

