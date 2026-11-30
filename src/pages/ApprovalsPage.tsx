import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { approvalsApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, Empty, Field, Icon, Modal, Skeleton, Tabs, Textarea } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { fmtDateTime, formatMoney } from '@/shared/lib/date'
import type { Approval } from '@/shared/types'

export default function ApprovalsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [tab, setTab] = useState<'pending' | 'decided'>('pending')
  const [target, setTarget] = useState<{ approval: Approval; decision: 'approved' | 'rejected' } | null>(null)

  const { data, isLoading } = useQuery({ queryKey: ['approvals'], queryFn: () => approvalsApi.list(user) })

  const decide = useMutation({
    mutationFn: (vars: { id: string; decision: 'approved' | 'rejected'; note: string }) =>
      approvalsApi.decide(vars.id, vars.decision, vars.note, user),
    onSuccess: (_r, vars) => {
      void qc.invalidateQueries({ queryKey: ['approvals'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
      void qc.invalidateQueries({ queryKey: ['member'] })
      void qc.invalidateQueries({ queryKey: ['shift'] })
      pushToast('success', vars.decision === 'approved' ? t('approvals.approved') : t('approvals.rejected'))
      setTarget(null)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const pending = (data ?? []).filter((a) => a.status === 'pending')
  const decided = (data ?? []).filter((a) => a.status !== 'pending')
  const list = tab === 'pending' ? pending : decided

  const typeTone = (type: Approval['type']): 'amber' | 'red' | 'blue' =>
    type === 'discount' ? 'amber' : type === 'void' ? 'red' : 'blue'

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow={t('navGroup.analytics')}
        icon={<Icon name="check" className="h-5 w-5" />}
        title={t('approvals.title')}
        subtitle={t('approvals.pending')}
      />

      <Tabs
        className="mb-3"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'pending', label: t('approvals.pending'), count: pending.length },
          { value: 'decided', label: t('approvals.decided'), count: decided.length },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : !list.length ? (
        <Card>
          <Empty title={t('approvals.empty')} icon="check" />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {list.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex flex-wrap items-start gap-2">
                <Badge tone={typeTone(a.type)}>{t(`approvals.${a.type}`)}</Badge>
                {a.status !== 'pending' && (
                  <Badge tone={a.status === 'approved' ? 'green' : 'red'}>
                    {a.status === 'approved' ? t('approvals.approved') : t('approvals.rejected')}
                  </Badge>
                )}
                <span className="ml-auto text-2xs text-ink-400">{fmtDateTime(a.requestedAt)}</span>
              </div>

              <div className="mt-2 grid gap-1 text-2sm">
                {a.memberName && (
                  <p className="font-semibold text-ink-900">
                    {t('approvals.member')}: {a.memberName}
                  </p>
                )}
                {a.amount !== undefined && (
                  <p className="tabular text-ink-700">
                    {t('common.amount')}: <b>{formatMoney(a.amount)}</b>
                    {a.discountPercent ? ` (${a.discountPercent}%)` : ''}
                  </p>
                )}
                <p className="text-ink-600">
                  {t('common.reason')}: {a.reason}
                </p>
                <p className="text-2xs text-ink-400">
                  {t('approvals.requestedBy')}: {a.requestedByName}
                </p>
                {a.decidedByName && (
                  <p className="text-2xs text-ink-400">
                    {t('approvals.decided')}: {a.decidedByName} · {a.decidedAt ? fmtDateTime(a.decidedAt) : ''}
                    {a.decisionNote ? ` · ${a.decisionNote}` : ''}
                  </p>
                )}
              </div>

              {a.status === 'pending' && (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => setTarget({ approval: a, decision: 'approved' })}
                    icon={<Icon name="check" className="h-3.5 w-3.5" />}
                  >
                    {t('approvals.approveBtn')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-danger-200 text-danger-600 hover:bg-danger-50"
                    onClick={() => setTarget({ approval: a, decision: 'rejected' })}
                    icon={<Icon name="x" className="h-3.5 w-3.5" />}
                  >
                    {t('approvals.rejectBtn')}
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {target && (
        <DecisionModal
          approval={target.approval}
          decision={target.decision}
          loading={decide.isPending}
          onClose={() => setTarget(null)}
          onSubmit={(note) => decide.mutate({ id: target.approval.id, decision: target.decision, note })}
        />
      )}
    </div>
  )
}

function DecisionModal({
  approval,
  decision,
  onClose,
  onSubmit,
  loading,
}: {
  approval: Approval
  decision: 'approved' | 'rejected'
  onClose: () => void
  onSubmit: (note: string) => void
  loading: boolean
}) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title={decision === 'approved' ? t('approvals.approveBtn') : t('approvals.rejectBtn')}
      subtitle={`${t(`approvals.${approval.type}`)} · ${approval.memberName ?? ''}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant={decision === 'approved' ? 'success' : 'danger'}
            onClick={() => onSubmit(note)}
            loading={loading}
          >
            {decision === 'approved' ? t('common.confirm') : t('approvals.rejectBtn')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <div className="rounded-xl bg-ink-50 px-3 py-2 text-2sm text-ink-600">
          {approval.reason}
          {approval.amount !== undefined && <span className="tabular ml-1 font-semibold">({formatMoney(approval.amount)})</span>}
        </div>
        <Field label={t('approvals.decisionNote')}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} autoFocus />
        </Field>
      </div>
    </Modal>
  )
}

