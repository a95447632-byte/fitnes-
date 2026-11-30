import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { memberTrainerApi } from '@/api/shop'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Icon, Select } from '@/shared/ui'
import { can } from '@/shared/lib/permissions'
import type { Member } from '@/shared/types'

/** A'zo kartochkasida: trener biriktirish (direktor/resepshn) */
export default function TrainerAssignBlock({ member, onDone }: { member: Member; onDone: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)

  const editable = can(user, 'members.edit')

  const { data: trainers } = useQuery({
    queryKey: ['trainers', 'available'],
    queryFn: () => memberTrainerApi.availableTrainers(),
  })

  const assign = useMutation({
    mutationFn: (trainerId: string | undefined) => memberTrainerApi.assign(member.id, trainerId, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['member', member.id] })
      void qc.invalidateQueries({ queryKey: ['members'] })
      pushToast('success', t('members.card.assigned'))
      onDone()
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const current = trainers?.find((tr) => tr.id === member.trainerId)

  return (
    <div className="mt-3 rounded-xl border border-ink-200 bg-ink-50/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <Icon name="dumbbell" className="h-4 w-4 text-ink-400" />
          <span className="text-xs font-semibold text-ink-700">{t('members.card.trainer')}</span>
        </div>

        {current ? (
          <Badge tone="brand">{current.fullName}</Badge>
        ) : (
          <Badge tone="gray">{t('members.card.noTrainer')}</Badge>
        )}

        {editable && (
          <Select
            value={member.trainerId ?? ''}
            onChange={(e) => assign.mutate(e.target.value || undefined)}
            disabled={assign.isPending}
            className="ml-auto h-9 w-full max-w-[16rem] text-2sm"
          >
            <option value="">{t('members.card.noTrainer')}</option>
            {(trainers ?? []).map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.fullName} — {tr.specialty}
              </option>
            ))}
          </Select>
        )}
      </div>
    </div>
  )
}
