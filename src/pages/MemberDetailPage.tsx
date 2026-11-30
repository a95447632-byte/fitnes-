import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { membersApi, settingsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { debt as calcDebt, deriveStatus, pickPrimarySubscription } from '@/api/domain'
import { Badge, Button, Card, CardHeader, Empty, Icon, Skeleton, Tabs } from '@/shared/ui'
import { MemberAvatar } from '@/shared/ui/PageHeader'
import PortalAccessCard from '@/features/members/PortalAccessCard'
import InfoTab from '@/features/members/InfoTab'
import PhotoModal from '@/features/members/PhotoModal'
import SellModal from '@/features/members/SellModal'
import PaymentModal from '@/features/members/PaymentModal'
import FreezeModal, { UnfreezeButton } from '@/features/members/FreezeModal'
import QrCardModal from '@/features/members/QrCardModal'
import SubRow from '@/features/members/SubRow'
import MemberPaymentsTab from '@/features/members/MemberPaymentsTab'
import MemberVisitsTab from '@/features/members/MemberVisitsTab'
import MemberFreezesTab from '@/features/members/MemberFreezesTab'
import { daysBetween, fmtDate, formatMoney, today } from '@/shared/lib/date'

type TabKey = 'info' | 'subscriptions' | 'payments' | 'visits' | 'freezes'

export default function MemberDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const navigate = useNavigate()
  const [tab, setTab] = useState<TabKey>('info')
  const [photoOpen, setPhotoOpen] = useState(false)
  const [sellOpen, setSellOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [freezeOpen, setFreezeOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)

  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })
  const { data: member, isLoading } = useQuery({
    queryKey: ['member', id],
    queryFn: () => membersApi.get(id!, user),
    enabled: !!id,
  })
  const { data: subs } = useQuery({
    queryKey: ['member', id, 'subs'],
    queryFn: () => membersApi.subscriptions(id!, user),
    enabled: !!id,
  })
  const { data: payments } = useQuery({
    queryKey: ['member', id, 'payments'],
    queryFn: () => membersApi.payments(id!, user),
    enabled: !!id,
  })
  const { data: visits } = useQuery({
    queryKey: ['member', id, 'visits'],
    queryFn: () => membersApi.visits(id!, user),
    enabled: !!id,
  })
  const { data: freezes } = useQuery({
    queryKey: ['member', id, 'freezes'],
    queryFn: () => membersApi.freezes(id!, user),
    enabled: !!id,
  })

  const primary = useMemo(() => {
    if (!subs?.length) return null
    if (!settings) {
      return [...subs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).find((s) => s.status === 'active') ?? subs[0]
    }
    return pickPrimarySubscription(subs, settings)
  }, [subs, settings])

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['member', id] })
    void qc.invalidateQueries({ queryKey: ['members'] })
  }

  if (isLoading || !member) {
    return (
      <div className="mx-auto max-w-6xl space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const totalDebt = (subs ?? []).reduce((sum, s) => sum + calcDebt(s), 0)
  const activeSub = primary
  const status = activeSub && settings ? deriveStatus(activeSub, settings) : null
  const isPendingApproval = !!activeSub?.awaitingDiscountApproval
  const rawDaysLeft = activeSub?.endDate ? daysBetween(today(), activeSub.endDate) : null
  const daysLeft = rawDaysLeft === null || isPendingApproval ? null : Math.max(0, rawDaysLeft)
  const isFrozen = status === 'frozen'

  return (
    <div className="mx-auto max-w-6xl">
      <button
        onClick={() => navigate('/members')}
        className="mb-3 inline-flex items-center gap-1.5 text-2sm font-medium text-ink-500 transition-colors hover:text-ink-800"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        {t('common.backToList')}
      </button>

      {/* Header card */}
      <Card className="mb-3 overflow-hidden">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3">
            <div className="relative">
              <MemberAvatar name={member.fullName} photoUrl={member.photoUrl} size={72} className="rounded-2xl" />
              <button
                onClick={() => setPhotoOpen(true)}
                className="absolute -bottom-1 -right-1 rounded-full bg-white p-1.5 text-ink-500 shadow ring-1 ring-ink-200 transition-colors hover:text-brand-600"
                title={t('members.card.photo')}
                aria-label={t('members.card.photo')}
              >
                <Icon name="camera" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-ink-900">{member.fullName}</h1>
              <p className="tabular text-2sm text-ink-500">{member.phone}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {activeSub ? (
                  <Badge
                    tone={status === 'active' ? 'green' : status === 'frozen' ? 'blue' : 'yellow'}
                    dot
                  >
                    {t(`subscriptions.status.${status}`)}
                  </Badge>
                ) : (
                  <Badge tone="gray" dot>
                    {t('members.statusNoSub')}
                  </Badge>
                )}
                {totalDebt > 0 && (
                  <Badge tone="red">
                    {t('checkin.debt')}: {formatMoney(totalDebt, { withCurrency: false })}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="sm:ml-auto">
            <div className="grid grid-cols-3 gap-2">
              <Button size="sm" variant="outline" onClick={() => setPayOpen(true)} icon={<Icon name="money" className="h-4 w-4" />}>
                {t('members.card.pay')}
              </Button>
              {isFrozen ? (
                <UnfreezeButton subscriptionId={activeSub!.id} onDone={refreshAll} />
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setFreezeOpen(true)}
                  disabled={!activeSub || status !== 'active'}
                  icon={<Icon name="snow" className="h-4 w-4" />}
                >
                  {t('members.card.freeze')}
                </Button>
              )}
              <Button size="sm" onClick={() => setSellOpen(true)} icon={<Icon name="plus" className="h-4 w-4" />}>
                {t('members.card.sell')}
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              block
              className="mt-2"
              onClick={() => setQrOpen(true)}
              icon={<Icon name="scan" className="h-4 w-4" />}
            >
              {t('members.card.qr')}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-ink-100 border-t border-ink-100 sm:grid-cols-4">
          <MiniBlock label={t('checkin.tariff')} value={activeSub?.tariffName ?? '—'} />
          <MiniBlock label={t('checkin.daysLeft')} value={daysLeft !== null ? String(daysLeft) : '—'} />
          <MiniBlock
            label={t('checkin.visitsLeft')}
            value={
              activeSub?.remainingVisits === null || activeSub?.remainingVisits === undefined
                ? '∞'
                : String(activeSub.remainingVisits)
            }
          />
          <MiniBlock
            label={t('checkin.expires')}
            value={isPendingApproval ? t('subscriptions.discountAwaitApproval') : fmtDate(activeSub?.endDate)}
          />
        </div>
      </Card>

      <Tabs
        className="mb-3 inline-flex"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'info', label: t('members.card.info') },
          { value: 'subscriptions', label: t('members.card.subscriptions'), count: subs?.length },
          { value: 'payments', label: t('members.card.payments'), count: payments?.length },
          { value: 'visits', label: t('members.card.visits'), count: visits?.length },
          { value: 'freezes', label: t('members.card.freezes'), count: freezes?.length },
        ]}
      />

      {tab === 'info' && (
        <div className="space-y-3">
          <InfoTab member={member} onSaved={refreshAll} onError={(m) => pushToast('error', m)} />
          <PortalAccessCard member={member} />
        </div>
      )}

      {tab === 'subscriptions' && (
        <Card className="overflow-hidden">
          <CardHeader title={t('members.card.subscriptions')} />
          {!subs?.length ? (
            <Empty title={t('members.card.noSubscriptions')} icon="tag" />
          ) : (
            <ul className="divide-y divide-ink-100">
              {subs.map((s) => (
                <SubRow key={s.id} sub={s} />
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'payments' && <MemberPaymentsTab memberId={member.id} payments={payments} />}
      {tab === 'visits' && <MemberVisitsTab visits={visits} />}
      {tab === 'freezes' && <MemberFreezesTab freezes={freezes} />}

      <PhotoModal open={photoOpen} onClose={() => setPhotoOpen(false)} member={member} onSaved={refreshAll} />
      {sellOpen && (
        <SellModal
          open={sellOpen}
          onClose={() => setSellOpen(false)}
          member={member}
          onSaved={() => {
            refreshAll()
            pushToast('success', t('common.saved'))
          }}
        />
      )}
      {payOpen && (
        <PaymentModal
          open={payOpen}
          onClose={() => setPayOpen(false)}
          member={member}
          debtTotal={totalDebt}
          onSaved={() => {
            refreshAll()
            pushToast('success', t('common.saved'))
          }}
        />
      )}
      {freezeOpen && activeSub && (
        <FreezeModal
          open={freezeOpen}
          onClose={() => setFreezeOpen(false)}
          sub={activeSub}
          onSaved={(days) => {
            refreshAll()
            pushToast('success', t('subscriptions.freezeSuccess', { days }))
          }}
        />
      )}
      {qrOpen && <QrCardModal member={member} onClose={() => setQrOpen(false)} />}
    </div>
  )
}

function MiniBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-2.5">
      <p className="text-3xs font-semibold uppercase tracking-wider text-ink-400">{label}</p>
      <p className="tabular mt-0.5 truncate text-2sm font-semibold text-ink-800">{value}</p>
    </div>
  )
}

