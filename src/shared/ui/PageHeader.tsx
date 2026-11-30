import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar } from '@/shared/ui'

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
  eyebrow,
  icon,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
  eyebrow?: string
  icon?: ReactNode
}) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-center justify-between gap-4', className)}>
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && (
          <span className="icon-chip-lime h-11 w-11 rounded-2xl">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-900" aria-hidden />
              {eyebrow}
            </p>
          )}
          <h1 className="display-head truncate text-[22px] leading-tight text-ink-900 sm:text-[26px]">
            {title}
          </h1>
          {subtitle && <p className="mt-0.5 text-[13px] font-medium text-ink-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}

type StatTone = 'default' | 'green' | 'red' | 'amber' | 'brand' | 'blue' | 'violet' | 'coal'

const STAT_TONES: Record<
  StatTone,
  { value: string; icon: string; accent: string; ring: string }
> = {
  default: {
    value: 'text-ink-900',
    icon: 'bg-ink-100 text-ink-600',
    accent: 'bg-ink-400',
    ring: 'ring-ink-200/70',
  },
  green: {
    value: 'text-emerald-700',
    icon: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60',
    accent: 'bg-emerald-500',
    ring: 'ring-emerald-200/60',
  },
  red: {
    value: 'text-rose-600',
    icon: 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/60',
    accent: 'bg-rose-500',
    ring: 'ring-rose-200/60',
  },
  amber: {
    value: 'text-ink-900',
    icon: 'bg-ink-100 text-ink-700 ring-1 ring-ink-200/80',
    accent: 'bg-ink-700',
    ring: 'ring-ink-200/80',
  },
  brand: {
    value: 'text-brand-700',
    icon: 'bg-brand-50 text-brand-600 ring-1 ring-brand-200/60',
    accent: 'bg-brand-500',
    ring: 'ring-brand-200/60',
  },
  blue: {
    value: 'text-sky-700',
    icon: 'bg-sky-50 text-sky-600 ring-1 ring-sky-200/60',
    accent: 'bg-sky-500',
    ring: 'ring-sky-200/60',
  },
  violet: {
    value: 'text-violet-700',
    icon: 'bg-violet-50 text-violet-600 ring-1 ring-violet-200/60',
    accent: 'bg-violet-500',
    ring: 'ring-violet-200/60',
  },
  coal: {
    value: 'text-white',
    icon: 'bg-white/10 text-brand-400 ring-1 ring-white/10',
    accent: 'bg-brand-400',
    ring: 'ring-white/10',
  },
}

export function StatCard({
  label,
  value,
  sub,
  tone = 'default',
  icon,
  trend,
  className,
  progress,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: StatTone
  icon?: ReactNode
  trend?: { dir: 'up' | 'down'; text: string }
  className?: string
  /** 0–100 oralig'idagi ko'rsatkich — pastda chiziq */
  progress?: number
}) {
  const tk = STAT_TONES[tone]
  const dark = tone === 'coal'
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border p-4.5 transition-all duration-200',
        dark
          ? 'border-brand-500/25 bg-coal-950 text-white shadow-lift'
          : 'border-brand-500/20 bg-white shadow-card hover:border-brand-500/50 hover:shadow-card-hover',
        className,
      )}
    >
      <div className="relative flex items-start justify-between gap-2.5">
        <p
          className={cn(
            'text-[11.5px] font-semibold tracking-tight',
            dark ? 'text-ink-400' : 'text-ink-500',
          )}
        >
          {label}
        </p>
        {icon && (
          <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', tk.icon)}>
            {icon}
          </span>
        )}
      </div>

      <p className={cn('stat-number relative mt-2 text-stat', tk.value)}>{value}</p>

      {(trend || sub) && (
        <div className="relative mt-2 flex items-center gap-2">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                trend.dir === 'up'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60'
                  : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/60',
              )}
            >
              {trend.dir === 'up' ? '↑' : '↓'} {trend.text}
            </span>
          )}
          {sub && (
            <p className={cn('truncate text-[12px]', dark ? 'text-ink-400' : 'text-ink-400')}>{sub}</p>
          )}
        </div>
      )}

      {progress !== undefined && (
        <div className={cn('relative mt-3.5 h-1.5 w-full overflow-hidden rounded-full', dark ? 'bg-white/10' : 'bg-ink-100')}>
          <div
            className={cn('h-full rounded-full transition-all duration-500', tk.accent)}
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </div>
  )
}

/** @deprecated — yangi Avatar bilan almashtirilgan, moslik uchun qoldirilgan */
export function MemberAvatar({
  name,
  photoUrl,
  size = 40,
  className,
}: {
  name: string
  photoUrl?: string
  size?: number
  className?: string
}) {
  return <Avatar name={name} src={photoUrl} size={size} className={className} />
}
