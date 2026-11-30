import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { checkinsApi } from '@/api/client'
import type { CheckinLookupResult } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, Empty, Icon, Input, Modal, Skeleton, Textarea } from '@/shared/ui'
import { MemberAvatar } from '@/shared/ui/PageHeader'
import CreateMemberModal from '@/features/members/CreateMemberModal'
import { cn } from '@/shared/lib/utils'
import { fmtDateTime, fmtTime, formatMoney } from '@/shared/lib/date'
import type { CheckIn, Member } from '@/shared/types'

export default function CheckinPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as 'uz' | 'ru'
  const user = useAuthStore((s) => s.user)!
  const pushToast = useUiStore((s) => s.pushToast)
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [term, setTerm] = useState('')
  const [result, setResult] = useState<CheckinLookupResult | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [newMemberOpen, setNewMemberOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')

  const focusSearch = useCallback(() => {
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [])

  useEffect(() => {
    focusSearch()
    const id = setInterval(() => {
      if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        focusSearch()
      }
    }, 2500)
    return () => clearInterval(id)
  }, [focusSearch])

  const { data: todayVisits, isLoading: visitsLoading } = useQuery({
    queryKey: ['checkins', 'today'],
    queryFn: () => checkinsApi.today(user),
    refetchInterval: 20_000,
  })

  const lookupMutation = useMutation({
    mutationFn: (q: string) => checkinsApi.lookup(q, user),
    onSuccess: (res) => {
      if (!res.candidates.length) {
        setNotFound(true)
        setResult(null)
      } else if (res.candidates.length === 1 && res.evaluation) {
        setNotFound(false)
        setResult(res)
      } else {
        setNotFound(false)
        setResult(res)
      }
      lookupMutation.reset()
    },
    onError: () => setNotFound(true),
  })

  const createMutation = useMutation({
    mutationFn: (vars: {
      memberId: string
      overrideBy?: string
      overrideReason?: string
      directorPin?: string
    }) => checkinsApi.create(vars, user),
    onSuccess: () => {
      pushToast('success', t('checkin.allowed'))
      void qc.invalidateQueries({ queryKey: ['checkins'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
      setTerm('')
      setResult(null)
      setNotFound(false)
      setOverrideOpen(false)
      setPin('')
      setOverrideReason('')
      focusSearch()
    },
    onError: (e: Error) => {
      const code = (e as { code?: string }).code
      if (code === 'invalid_pin' || code === 'pin_locked') setPinError(true)
      pushToast('error', e.message)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = term.trim()
    if (!q) return
    lookupMutation.mutate(q)
  }

  const confirmEntry = (member: Member) => {
    createMutation.mutate({ memberId: member.id })
  }

  const submitOverride = async () => {
    setPinError(false)
    if (!overrideReason.trim()) {
      pushToast('error', t('subscriptions.discountReasonRequired'))
      return
    }
    const memberId =
      result?.member?.id ?? result?.candidates[0]?.id ?? undefined
    if (!memberId) return
    // PIN API darajasida tekshiriladi (brute-force limiti bilan).
    // Xato bo'lsa mutation onError pinError'ni yoqadi.
    createMutation.mutate({
      memberId,
      overrideBy: user.id,
      overrideReason: overrideReason.trim(),
      directorPin: pin.trim(),
    })
  }

  const selectCandidate = (member: Member) => {
    const evaluation = checkinsApi.evaluate(member)
    setResult({ candidates: [member], member, evaluation })
  }

  const inGym = todayVisits?.filter((v) => !v.checkedOutAt) ?? []
  const evalResult = result?.evaluation
  const selectedMember = result?.member ?? (result?.candidates.length === 1 ? result.candidates[0] : undefined)

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        {/* ---------------- left: scan + result ---------------- */}
        <div className="space-y-3">
          <Card className="relative overflow-hidden rounded-2xl border border-brand-500/40 bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700 p-0 text-white shadow-glow">
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-athletic-grid opacity-25" />
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/15 blur-3xl"
            />
            <div className="relative p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white ring-1 ring-white/25 backdrop-blur-sm">
                    <Icon name="scan" className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="display-head text-[15px] leading-none text-white">
                      {t('checkin.title')}
                    </p>
                    <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brand-100">
                      {t('checkin.scanLabel')}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-sm">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-70" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  live
                </span>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="relative">
                  <Icon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/75"
                  />
                  <input
                    ref={inputRef}
                    value={term}
                    onChange={(e) => {
                      setTerm(e.target.value)
                      if (notFound) setNotFound(false)
                    }}
                    placeholder={t('checkin.placeholder')}
                    className="h-14 w-full rounded-xl border border-white/30 bg-white/15 pl-11 pr-28 text-[15px] font-medium text-white backdrop-blur-sm placeholder:font-normal placeholder:text-white/70 focus:border-white focus:bg-white/20 focus:outline-none"
                    autoComplete="off"
                  />
                  <Button
                    type="submit"
                    variant="white"
                    size="md"
                    className="absolute right-2 top-2 font-semibold text-brand-700 hover:bg-brand-50"
                    loading={lookupMutation.isPending}
                  >
                    {t('checkin.search')}
                  </Button>
                </div>
                <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-brand-100">
                  <Icon name="info" className="h-3.5 w-3.5" />
                  {t('checkin.hint')}
                </p>
              </form>
            </div>
          </Card>

          {notFound && (
            <Card className="animate-fade-in border-danger-200 bg-danger-50/50 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-xl bg-danger-100 p-2.5 text-danger-600">
                  <Icon name="alert" className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-danger-800">{t('checkin.notFound')}</p>
                  <p className="truncate text-xs text-danger-600">«{term}» — {t('checkin.notFound')}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-danger-300 bg-white text-danger-700 hover:bg-danger-50"
                  onClick={() => setNewMemberOpen(true)}
                  icon={<Icon name="plus" className="h-3.5 w-3.5" />}
                >
                  {t('checkin.registerNew')}
                </Button>
              </div>
            </Card>
          )}

          {result && result.candidates.length > 1 && !result.member && (
            <Card className="animate-fade-in overflow-hidden">
              <div className="border-b border-ink-100 px-4 py-2.5 text-2sm font-semibold text-ink-700">
                {t('checkin.multiple')}
              </div>
              <div className="divide-y divide-ink-100">
                {result.candidates.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => selectCandidate(c)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-brand-50/50"
                  >
                    <MemberAvatar name={c.fullName} photoUrl={c.photoUrl} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-900">{c.fullName}</p>
                      <p className="text-xs text-ink-500">{c.phone}</p>
                    </div>
                    <Icon name="chevronRight" className="h-4 w-4 text-ink-300" />
                  </button>
                ))}
              </div>
            </Card>
          )}

          {selectedMember && evalResult && (
            <ResultCard
              member={selectedMember}
              evaluation={evalResult}
              lang={lang}
              t={t}
              onConfirm={() => confirmEntry(selectedMember)}
              onOverride={() => {
                setPin('')
                setPinError(false)
                setOverrideReason('')
                setOverrideOpen(true)
              }}
              loading={createMutation.isPending}
            />
          )}

          {!result && !notFound && !lookupMutation.isPending && (
            <Card className="border-dashed bg-white/80">
              <Empty
                title={t('checkin.scanLabel')}
                hint={t('checkin.hint')}
                icon="scan"
              />
            </Card>
          )}

          {(lookupMutation.isPending || createMutation.isPending) && !selectedMember && (
            <Card className="p-5">
              <Skeleton className="h-24 w-full" />
            </Card>
          )}
        </div>

        {/* ---------------- right: today's visits ---------------- */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Card className="relative overflow-hidden p-4.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                {t('checkin.todayVisits')}
              </p>
              <p className="stat-number mt-2 text-stat text-ink-900">{todayVisits?.length ?? 0}</p>
            </Card>
            <Card className="relative overflow-hidden p-4.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                {inGym.length > 0 && (
                  <span className="dot-live text-brand-500" aria-hidden>
                    <span className="h-2 w-2 rounded-full bg-brand-500" />
                  </span>
                )}
                {t('checkin.inGym')}
              </p>
              <p className="stat-number mt-2 text-stat text-ink-900">{inGym.length}</p>
            </Card>
          </div>

          <Card className="flex max-h-[calc(100vh-15rem)] flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <h3 className="flex items-center gap-2 text-[12px] font-bold tracking-tight text-ink-800">
                <Icon name="clock" className="h-4 w-4 text-brand-500" />
                {t('checkin.todayVisits')}
              </h3>
              <Badge tone="brand">{todayVisits?.length ?? 0}</Badge>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {visitsLoading ? (
                <div className="space-y-2 p-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !todayVisits?.length ? (
                <Empty title={t('checkin.emptyVisits')} icon="clock" />
              ) : (
                <ul className="divide-y divide-ink-100">
                  {todayVisits.map((v) => (
                    <VisitRow key={v.id} visit={v} onCheckout={() => {
                      void checkinsApi.checkout(v.id, user).then(() => {
                        void qc.invalidateQueries({ queryKey: ['checkins'] })
                      })
                    }} />
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Yangi a'zo ro'yxatga olish — qidiruv topilmaganda */}
      <CreateMemberModal
        open={newMemberOpen}
        onClose={() => {
          setNewMemberOpen(false)
          focusSearch()
        }}
        initialFullName={/^[\p{L}\s'`]+$/u.test(term.trim()) ? term.trim() : ''}
        initialPhone={/\d/.test(term) ? term.trim() : ''}
        onSaved={(member) => {
          pushToast('success', t('members.created'))
          void qc.invalidateQueries({ queryKey: ['members'] })
          setNewMemberOpen(false)
          setTerm('')
          setNotFound(false)
          // yangi a'zo darhol tanlanadi → abonement sotish mumkin
          const evaluation = checkinsApi.evaluate(member)
          setResult({ candidates: [member], member, evaluation })
          focusSearch()
        }}
        onError={(msg) => pushToast('error', msg)}
      />

      {/* Override modal */}
      <Modal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title={t('checkin.overrideTitle')}
        subtitle={selectedMember?.fullName}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOverrideOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={submitOverride} loading={createMutation.isPending}>
              {t('checkin.overrideSubmit')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-xl bg-ink-100 px-3 py-2.5 text-xs text-ink-800 ring-1 ring-ink-200">
            <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{evalResult?.reasonCode ? t(`checkin.${evalResult.reasonCode}`) : t('checkin.denied')}</span>
          </div>
          <div>
            <span className="mb-1.5 block text-2sm font-medium text-ink-700">
              {t('checkin.overridePin')} <span className="text-danger-600">*</span>
            </span>
            <Input
              value={pin}
              onChange={(e) => {
                setPin(e.target.value)
                setPinError(false)
              }}
              type="password"
              inputMode="numeric"
              maxLength={8}
              placeholder="••••"
              invalid={pinError}
              autoFocus
              className="text-center text-lg tracking-[0.4em]"
            />
            {pinError ? (
              <p className="mt-1 text-xs text-danger-600">{t('checkin.pinWrong')}</p>
            ) : (
              <p className="mt-1 text-2xs text-ink-400">{t('checkin.demoPin')}</p>
            )}
          </div>
          <div>
            <span className="mb-1.5 block text-2sm font-medium text-ink-700">
              {t('checkin.overrideReason')} <span className="text-danger-600">*</span>
            </span>
            <Textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              rows={3}
              placeholder={t('checkin.overrideReasonPlaceholder')}
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}

function VisitRow({ visit, onCheckout }: { visit: CheckIn; onCheckout: () => void }) {
  const { t } = useTranslation()
  const stillIn = !visit.checkedOutAt
  return (
    <li className="flex items-center gap-3 px-3.5 py-2.5">
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-2xs font-bold',
          stillIn ? 'bg-brand-50 text-brand-600 ring-1 ring-brand-500/30' : 'bg-ink-100 text-ink-500',
        )}
      >
        {stillIn ? <Icon name="check" className="h-4 w-4" /> : <Icon name="clock" className="h-3.5 w-3.5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-2sm font-semibold text-ink-800">{visit.memberName}</p>
        <p className="text-2xs text-ink-400">
          {fmtTime(visit.checkedInAt)}
          {visit.checkedOutAt ? ` → ${fmtTime(visit.checkedOutAt)}` : ` · ${t('checkin.inGym')}`}
          {visit.overrideReason ? ' · override' : ''}
        </p>
      </div>
      {stillIn && (
        <button
          onClick={onCheckout}
          className="rounded-lg border border-brand-500/40 px-2.5 py-1 text-2xs font-semibold text-brand-700 transition hover:border-brand-500 hover:bg-brand-50"
        >
          {t('checkin.checkout')}
        </button>
      )}
    </li>
  )
}

function ResultCard({
  member,
  evaluation,
  lang,
  t,
  onConfirm,
  onOverride,
  loading,
}: {
  member: Member
  evaluation: NonNullable<CheckinLookupResult['evaluation']>
  lang: 'uz' | 'ru'
  t: (k: string, opts?: Record<string, unknown>) => string
  onConfirm: () => void
  onOverride: () => void
  loading: boolean
}) {
  const ok = evaluation.result === 'green'
  const warn = evaluation.result === 'yellow'
  const blocked = evaluation.result === 'red'

  const shell = ok
    ? 'border-brand-500/50 bg-gradient-to-br from-brand-50/60 to-white'
    : warn
      ? 'border-ink-300 bg-gradient-to-br from-ink-50 to-white'
      : 'border-danger-300 bg-gradient-to-br from-danger-50 to-white'

  const headTone = ok ? 'text-brand-700' : warn ? 'text-ink-800' : 'text-danger-700'
  const iconBg = ok ? 'bg-brand-500' : warn ? 'bg-ink-900' : 'bg-danger-500'
  const label = ok ? t('checkin.green') : warn ? t('checkin.yellow') : t('checkin.red')

  return (
    <Card className={cn('animate-fade-in overflow-hidden border', shell)}>
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm', iconBg, ok && 'animate-pulse-ring')}>
            <Icon name={ok ? 'check' : warn ? 'alert' : 'warning'} className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold text-ink-900">{member.fullName}</h2>
              <span className={cn('text-2sm font-semibold', headTone)}>· {label}</span>
            </div>
            <p className="mt-0.5 text-xs text-ink-500">
              {member.phone}
            </p>
            {blocked && evaluation.reasonCode && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-danger-100/70 px-2.5 py-1 text-xs font-medium text-danger-700">
                <Icon name="alert" className="h-3.5 w-3.5" />
                {t(`checkin.${evaluation.reasonCode}`)}
              </p>
            )}
            {warn && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-800">
                <Icon name="money" className="h-3.5 w-3.5" />
                {t('checkin.debt')}: {formatMoney(evaluation.debt)}
              </p>
            )}
            {evaluation.isRepeat && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800">
                <Icon name="info" className="h-3.5 w-3.5" />
                {t('checkin.repeatVisit')}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <MiniStat label={t('checkin.tariff')} value={evaluation.subscription?.tariffName ?? '—'} />
          <MiniStat
            label={t('checkin.daysLeft')}
            value={evaluation.daysLeft !== null ? String(Math.max(0, evaluation.daysLeft)) : '—'}
            tone={evaluation.daysLeft !== null && evaluation.daysLeft <= 3 ? 'red' : undefined}
          />
          <MiniStat
            label={t('checkin.visitsLeft')}
            value={evaluation.visitsLeft !== null ? String(evaluation.visitsLeft) : '∞'}
            tone={evaluation.visitsLeft !== null && evaluation.visitsLeft <= 2 ? 'red' : undefined}
          />
          <MiniStat
            label={t('checkin.debt')}
            value={evaluation.debt > 0 ? formatMoney(evaluation.debt, { withCurrency: false }) : '0'}
            tone={evaluation.debt > 0 ? 'red' : 'green'}
          />
        </div>

        {evaluation.subscription?.endDate && (
          <p className="mt-3 text-2xs text-ink-500">
            {t('checkin.expires')}: {fmtDateTime(evaluation.subscription.endDate).slice(0, 10)} ·{' '}
            {formatMoney(evaluation.subscription.totalPrice)}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-brand-500/15 bg-white/80 px-5 py-3">
        {!blocked ? (
          <Button variant={ok ? 'success' : 'primary'} size="md" onClick={onConfirm} loading={loading} icon={<Icon name="check" className="h-4 w-4" />}>
            {t('checkin.allowed')}
          </Button>
        ) : (
          <Button variant="danger" size="md" onClick={onOverride} icon={<Icon name="pin" className="h-4 w-4" />}>
            {t('checkin.directorOverride')}
          </Button>
        )}
        <Link
          to={`/members/${member.id}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-500/40 bg-white px-3.5 text-sm font-semibold text-ink-800 shadow-soft transition-colors hover:border-brand-500 hover:bg-brand-50/50"
        >
          <Icon name="eye" className="h-4 w-4" />
          {t('common.view')}
        </Link>
        <span className="ml-auto text-2xs text-ink-400" title="lang">
          {lang.toUpperCase()}
        </span>
      </div>
    </Card>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: 'red' | 'green' }) {
  return (
    <div className="rounded-xl bg-white/80 px-3 py-2 ring-1 ring-inset ring-brand-500/20">
      <p className="truncate text-3xs font-medium uppercase tracking-wide text-ink-400">{label}</p>
      <p
        className={cn(
          'tabular mt-0.5 truncate text-2sm font-bold',
          tone === 'red' ? 'text-danger-600' : tone === 'green' ? 'text-brand-600' : 'text-ink-800',
        )}
      >
        {value}
      </p>
    </div>
  )
}
