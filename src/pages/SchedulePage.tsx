import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { scheduleApi, trainersApi, membersApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { can } from '@/shared/lib/permissions'
import { Badge, Button, Card, CardHeader, Empty, Field, Icon, Input, Modal, Select, Skeleton } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { cn } from '@/shared/lib/utils'
import { addDays, dayjs, fmtDate, today } from '@/shared/lib/date'
import type { Attendance, ClassSession, Member, Schedule } from '@/shared/types'

const WEEKDAY_NAMES = ['Du', 'Se', 'Cho', 'Pay', 'Ju', 'Sha', 'Ya']

export default function SchedulePage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [weekOffset, setWeekOffset] = useState(0)
  const [selected, setSelected] = useState<ClassSession | null>(null)
  const [newOpen, setNewOpen] = useState(false)

  const canManage = can(user, 'schedule.manage')
  const isTrainer = user.role === 'trainer'

  const weekStart = useMemo(() => dayjs().startOf('isoWeek').add(weekOffset, 'week'), [weekOffset])
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day')),
    [weekStart],
  )
  const from = weekDays[0].format('YYYY-MM-DD')
  const to = weekDays[6].format('YYYY-MM-DD')

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['sessions', from, to, isTrainer ? user.trainerId : 'all'],
    queryFn: () => scheduleApi.sessions(from, to, isTrainer ? user.trainerId : undefined, user),
  })

  const { data: trainers } = useQuery({ queryKey: ['trainers'], queryFn: () => trainersApi.list() })

  const dayLabel = (d: ReturnType<typeof dayjs>) => {
    return WEEKDAY_NAMES[(d.isoWeekday() - 1) % 7]
  }

  const todayStr = today()

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        eyebrow={t('navGroup.operations')}
        icon={<Icon name="calendar" className="h-5 w-5" />}
title={t('schedule.title')}
        subtitle={`${fmtDate(from)} — ${fmtDate(to)}`}
        actions={
          <>
            <div className="flex items-center gap-1 rounded-xl border border-ink-200 bg-white p-1">
              <button onClick={() => setWeekOffset((w) => w - 1)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100">
                <Icon name="chevronLeft" className="h-4 w-4" />
              </button>
              <button onClick={() => setWeekOffset(0)} className="px-2 text-xs font-semibold text-ink-700">
                {t('schedule.week')}
              </button>
              <button onClick={() => setWeekOffset((w) => w + 1)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100">
                <Icon name="chevronRight" className="h-4 w-4" />
              </button>
            </div>
            {canManage && (
              <Button onClick={() => setNewOpen(true)} icon={<Icon name="plus" className="h-4 w-4" />}>
                {t('schedule.new')}
              </Button>
            )}
          </>
        }
      />

      {isLoading ? (
        <div className="grid gap-3 lg:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-2.5 lg:grid-cols-7">
          {weekDays.map((day) => {
            const key = day.format('YYYY-MM-DD')
            const daySessions = (sessions ?? []).filter((s) => s.sessionDate === key)
            const isToday = key === todayStr
            return (
              <div
                key={key}
                className={cn(
                  'flex min-h-[9rem] flex-col rounded-2xl border bg-white p-2.5',
                  isToday ? 'border-brand-300 ring-1 ring-brand-200' : 'border-ink-200/80',
                )}
              >
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <p className={cn('text-2xs font-bold uppercase tracking-wide', isToday ? 'text-brand-600' : 'text-ink-400')}>
                      {dayLabel(day)}
                    </p>
                    <p className={cn('tabular text-[15px] font-bold', isToday ? 'text-brand-700' : 'text-ink-800')}>
                      {day.format('DD.MM')}
                    </p>
                  </div>
                  {daySessions.length > 0 && <Badge tone="gray">{daySessions.length}</Badge>}
                </div>

                <div className="flex-1 space-y-1.5">
                  {!daySessions.length && (
                    <p className="py-4 text-center text-2xs text-ink-300">—</p>
                  )}
                  {daySessions.map((s) => {
                    const trainer = (trainers ?? []).find((tr) => tr.id === s.trainerId)
                    return (
                      <button
                        key={s.id}
                        onClick={() => setSelected(s)}
                        className={cn(
                          'w-full rounded-xl border px-2 py-1.5 text-left transition hover:shadow-sm',
                          s.status === 'completed'
                            ? 'border-ink-200 bg-ink-50 text-ink-600'
                            : s.status === 'cancelled'
                              ? 'border-danger-200 bg-danger-50/60 text-danger-700'
                              : 'border-brand-200 bg-brand-50/70 text-brand-900 hover:bg-brand-50',
                        )}
                      >
                        <p className="tabular text-2xs font-bold">{s.startTime}</p>
                        <p className="truncate text-2xs font-semibold">{s.title}</p>
                        <p className="truncate text-3xs text-ink-500">{trainer?.fullName ?? '—'}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Card className="mt-4 overflow-hidden">
        <CardHeader title={t('schedule.sessions')} subtitle={`${sessions?.length ?? 0} ${t('common.rows')}`} />
        {!sessions?.length ? (
          <Empty title={t('schedule.noSessions')} icon="calendar" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50/60 text-2xs uppercase tracking-wide text-ink-500">
                  <th className="px-4 py-2 font-semibold">{t('common.date')}</th>
                  <th className="px-3 py-2 font-semibold">{t('schedule.startTime')}</th>
                  <th className="px-3 py-2 font-semibold">{t('common.name')}</th>
                  <th className="px-3 py-2 font-semibold">{t('schedule.trainer')}</th>
                  <th className="px-3 py-2 font-semibold">{t('common.status')}</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {sessions.map((s) => {
                  const trainer = (trainers ?? []).find((tr) => tr.id === s.trainerId)
                  return (
                    <tr key={s.id} className="transition hover:bg-ink-50/50">
                      <td className="px-4 py-2 text-2sm text-ink-700">{fmtDate(s.sessionDate)}</td>
                      <td className="tabular px-3 py-2 text-2sm text-ink-700">
                        {s.startTime} · {s.durationMin}'
                      </td>
                      <td className="px-3 py-2 text-2sm font-semibold text-ink-900">{s.title}</td>
                      <td className="px-3 py-2 text-2sm text-ink-600">{trainer?.fullName ?? '—'}</td>
                      <td className="px-3 py-2">
                        <Badge tone={s.status === 'completed' ? 'green' : s.status === 'cancelled' ? 'red' : 'blue'}>
                          {t(`schedule.status.${s.status}`)}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          onClick={() => setSelected(s)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          {s.status === 'completed' ? t('schedule.attendance') : t('common.view')}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selected && (
        <AttendanceModal
          session={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ['sessions'] })
            pushToast('success', t('common.saved'))
          }}
        />
      )}

      <NewScheduleModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        trainers={trainers ?? []}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['sessions'] })
          pushToast('success', t('common.saved'))
        }}
      />
    </div>
  )
}

function AttendanceModal({
  session,
  onClose,
  onSaved,
}: {
  session: ClassSession
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [items, setItems] = useState<Attendance[] | null>(null)
  const [search, setSearch] = useState('')

  const { data: existing } = useQuery({
    queryKey: ['attendance', session.id],
    queryFn: () => scheduleApi.attendance(session.id),
  })
  const { data: members } = useQuery({ queryKey: ['members'], queryFn: () => membersApi.list(user) })

  const current = items ?? existing ?? []
  const canMark = session.status !== 'cancelled'
  const staff = can(user, 'attendance.mark')

  const filteredMembers = useMemo(() => {
    const list = members ?? []
    const q = search.trim().toLowerCase()
    if (!q) return []
    return list.filter((m) => m.member.fullName.toLowerCase().includes(q)).slice(0, 6)
  }, [members, search])

  const save = useMutation({
    mutationFn: () => scheduleApi.saveAttendance(session.id, current, user),
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })

  const enroll = async (m: Member) => {
    const at = await scheduleApi.enroll(session.id, m, user)
    setItems([...(current.filter((c) => c.memberId !== at.memberId)), at])
    setSearch('')
  }

  const setStatus = (id: string, status: Attendance['status']) => {
    setItems(current.map((c) => (c.id === id ? { ...c, status } : c)))
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`${session.title} · ${session.startTime}`}
      subtitle={`${fmtDate(session.sessionDate)} · ${t(`schedule.status.${session.status}`)}`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.close')}</Button>
          {staff && canMark && (
            <Button onClick={() => save.mutate()} loading={save.isPending}>
              {t('schedule.saveAttendance')}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {(['present', 'late', 'absent'] as const).map((st) => (
            <div key={st} className="rounded-xl bg-ink-50 px-3 py-2 text-center">
              <p className="text-3xs font-medium uppercase tracking-wide text-ink-400">{t(`schedule.${st}`)}</p>
              <p className="tabular text-lg font-bold text-ink-900">{current.filter((c) => c.status === st).length}</p>
            </div>
          ))}
        </div>

        {staff && canMark && (
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('schedule.enroll')}
              className="pl-9"
            />
            {!!filteredMembers.length && (
              <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-ink-200 bg-white shadow-pop">
                {filteredMembers.map((m) => (
                  <button
                    key={m.member.id}
                    onClick={() => void enroll(m.member)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-2sm hover:bg-brand-50"
                  >
                    <span className="font-medium text-ink-800">{m.member.fullName}</span>
                    <span className="text-2xs text-ink-400">{m.member.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!current.length ? (
          <Empty title={t('schedule.participants')} hint={t('schedule.enroll')} icon="users" />
        ) : (
          <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
            {current.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-2sm font-medium text-ink-800">{c.memberName}</span>
                {staff && canMark ? (
                  <div className="flex gap-1">
                    {(['present', 'late', 'absent'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setStatus(c.id, st)}
                        className={cn(
                          'rounded-lg px-2 py-1 text-2xs font-semibold transition',
                          c.status === st
                            ? st === 'present'
                              ? 'bg-success-600 text-white'
                              : st === 'late'
                                ? 'bg-warning-500 text-white'
                                : 'bg-danger-600 text-white'
                            : 'bg-ink-100 text-ink-500 hover:bg-ink-200',
                        )}
                      >
                        {t(`schedule.${st}`)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Badge tone={c.status === 'present' ? 'green' : c.status === 'late' ? 'yellow' : 'red'}>
                    {t(`schedule.${c.status}`)}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

function NewScheduleModal({
  open,
  onClose,
  trainers,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  trainers: Array<{ id: string; fullName: string }>
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [title, setTitle] = useState('')
  const [trainerId, setTrainerId] = useState(trainers[0]?.id ?? '')
  const [dayOfWeek, setDayOfWeek] = useState(1)
  const [startTime, setStartTime] = useState('18:00')
  const [durationMin, setDurationMin] = useState(60)
  const [capacity, setCapacity] = useState(15)

  const names = WEEKDAY_NAMES

  const mutation = useMutation({
    mutationFn: (s: Omit<Schedule, 'id' | 'isActive'>) => scheduleApi.createSchedule(s, user),
    onSuccess: () => {
      onSaved()
      onClose()
      setTitle('')
    },
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('schedule.new')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={() =>
              mutation.mutate({ title: title.trim(), trainerId, dayOfWeek, startTime, durationMin, capacity })
            }
            loading={mutation.isPending}
            disabled={!title.trim() || !trainerId}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('common.name')} required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="CrossFit" autoFocus />
        </Field>
        <Field label={t('schedule.trainer')}>
          <Select value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
            {trainers.map((tr) => (
              <option key={tr.id} value={tr.id}>{tr.fullName}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('schedule.dayOfWeek')}>
          <Select value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
            {names.map((n, i) => (
              <option key={n} value={i + 1}>{n}</option>
            ))}
          </Select>
        </Field>
        <Field label={t('schedule.startTime')}>
          <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('schedule.duration')}>
            <Input type="number" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} />
          </Field>
          <Field label={t('schedule.capacity')}>
            <Input type="number" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
          </Field>
        </div>
        <p className="text-2xs text-ink-400">
          {t('common.from')} {addDays(today(), 0)}
        </p>      </div>
    </Modal>
  )
}

