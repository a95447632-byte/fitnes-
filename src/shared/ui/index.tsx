import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  forwardRef,
  useEffect,
} from 'react'
import { cn } from '@/shared/lib/utils'

/* ================================ Button ================================= */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline' | 'subtle' | 'white' | 'dark'
type Size = 'xs' | 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_4px_14px_-3px_rgba(16,185,129,0.42)] hover:from-brand-600 hover:to-brand-700 hover:shadow-[0_6px_18px_-3px_rgba(16,185,129,0.5)]',
  secondary:
    'bg-ink-950 text-white border border-brand-500/35 shadow-soft hover:border-brand-500 hover:bg-ink-900',
  ghost: 'text-ink-700 hover:bg-brand-50/70 hover:text-brand-700 active:bg-brand-100/70',
  subtle: 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-500/35 hover:bg-brand-100',
  danger: 'bg-danger-600 text-white shadow-soft hover:bg-danger-700',
  success: 'bg-brand-600 text-white shadow-[0_4px_12px_-3px_rgba(5,150,105,0.35)] hover:bg-brand-700',
  outline: 'border border-brand-500/45 bg-white text-ink-900 shadow-soft hover:border-brand-600 hover:bg-brand-50/60 hover:text-brand-800',
  white: 'bg-white text-ink-950 border border-brand-500/30 shadow-card hover:border-brand-500 hover:bg-brand-50/30',
  dark: 'bg-coal-950 text-white border border-brand-500/35 shadow-soft hover:border-brand-500 hover:bg-coal-900',
}

const SIZES: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-[11.5px] gap-1 rounded-lg',
  sm: 'h-8.5 px-3 text-[12.5px] gap-1.5 rounded-xl',
  md: 'h-10 px-4 text-[13.5px] gap-2 rounded-xl',
  lg: 'h-11 px-6 text-[14px] gap-2 rounded-xl',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  full?: boolean
  /** eski API mosligi */
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, icon, iconRight, full, block, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap font-semibold tracking-[-0.01em] transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/45 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none',
        'active:scale-[0.98]',
        VARIANTS[variant],
        SIZES[size],
        (full || block) && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
      {iconRight}
    </button>
  )
})

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('h-4 w-4 shrink-0 animate-spin', className)} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/* ================================ Inputs ================================= */

const fieldBase =
  'w-full rounded-xl border border-brand-500/25 bg-white text-[13.5px] font-medium text-ink-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 placeholder:font-normal placeholder:text-ink-400 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500'

const fieldIdle =
  'hover:border-brand-500/55 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15'
const fieldInvalid =
  'border-danger-400 bg-danger-50/40 focus:border-danger-500 focus:outline-none focus:ring-4 focus:ring-danger-500/15'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(fieldBase, 'h-10 px-3.5', invalid ? fieldInvalid : fieldIdle, className)}
        {...rest}
      />
    )
  },
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(fieldBase, 'resize-none px-3.5 py-2.5', invalid ? fieldInvalid : fieldIdle, className)}
        {...rest}
      />
    )
  },
)

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, children, invalid, ...rest }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(
            fieldBase,
            'h-10 cursor-pointer appearance-none pl-3.5 pr-9',
            invalid ? fieldInvalid : fieldIdle,
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <svg
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    )
  },
)

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
  htmlFor,
}: {
  label?: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
  htmlFor?: string
}) {
  return (
    <div className={cn('block', className)}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold text-ink-700">
          {label}
          {required && <span className="text-danger-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-danger-600">
          <Icon name="alert" className="h-3.5 w-3.5" />
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[11.5px] text-ink-400">{hint}</p>
      ) : null}
    </div>
  )
}

/* ================================= Badge ================================= */

type Tone = 'gray' | 'green' | 'yellow' | 'amber' | 'red' | 'blue' | 'brand' | 'violet'

const TONES: Record<Tone, string> = {
  gray: 'bg-ink-100 text-ink-600 ring-ink-200/80',
  green: 'bg-ink-900 text-white ring-ink-900',
  yellow: 'bg-ink-100 text-ink-800 ring-ink-300',
  amber: 'bg-ink-100 text-ink-800 ring-ink-300',
  red: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  blue: 'bg-ink-100 text-ink-700 ring-ink-200/80',
  brand: 'bg-ink-100 text-ink-900 ring-ink-200/80',
  violet: 'bg-ink-100 text-ink-700 ring-ink-200/80',
}

export function Badge({
  tone = 'gray',
  children,
  className,
  dot,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
  dot?: boolean
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

/* ================================== Card ================================= */

export function Card({
  className,
  children,
  interactive,
  as: Tag = 'div',
}: {
  className?: string
  children: ReactNode
  interactive?: boolean
  as?: 'div' | 'section' | 'article'
}) {
  return (
    <Tag className={cn(interactive ? 'surface-interactive' : 'surface', className)}>
      {children}
    </Tag>
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3.5', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && <span className="icon-chip h-8 w-8">{icon}</span>}
        <div className="min-w-0">
          <h3 className="truncate font-display text-[14px] font-bold tracking-tight text-ink-900">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-[12px] text-ink-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/* ================================== Modal ================================ */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  icon,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  icon?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-coal-950/60 backdrop-blur-sm animate-[fade-in_.15s_ease-out]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative flex max-h-[92vh] w-full animate-zoom-in flex-col overflow-hidden rounded-t-3xl border border-brand-500/30 bg-white shadow-pop sm:rounded-2xl',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className="icon-chip h-9 w-9">{icon}</span>}
            <div className="min-w-0">
              <h2 className="truncate font-display text-[16px] font-bold tracking-tight text-ink-900">
                {title}
              </h2>
              {subtitle && <p className="mt-0.5 truncate text-[12.5px] text-ink-500">{subtitle}</p>}
            </div>
          </div>
          <button
            onClick={onClose}
            className="-mr-1 -mt-0.5 rounded-xl p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-900"
            aria-label="close"
          >
            <Icon name="x" className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-ink-100 bg-ink-50/70 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/* ================================== Icon ================================= */

const ICONS: Record<string, ReactNode> = {
  x: <path d="M18 6 6 18M6 6l12 12" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m20 6-11 11-5-5" />,
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1a7 7 0 0 1 14 0v1" />
    </>
  ),
  tag: (
    <>
      <path d="M20.6 13.4 12 4.8H5v7l8.6 8.6a2 2 0 0 0 2.8 0l4.2-4.2a2 2 0 0 0 0-2.8Z" />
      <circle cx="8.5" cy="8.5" r="1.2" />
    </>
  ),
  wallet: (
    <>
      <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5" />
      <circle cx="16.5" cy="12" r="1.2" />
    </>
  ),
  receipt: (
    <>
      <path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3Z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 11h18" />
    </>
  ),
  dumbbell: <path d="M6.5 6.5v11M3.5 9v6M17.5 6.5v11M20.5 9v6M6.5 12h11" />,
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-5 3 3 5-7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </>
  ),
  scan: (
    <>
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M3 12h18" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3 2 21h20L12 3Z" />
      <path d="M12 9v5M12 17.5v.5" />
    </>
  ),
  camera: (
    <>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" />
      <circle cx="12" cy="13" r="4" />
    </>
  ),
  print: (
    <>
      <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" rx="1.5" />
    </>
  ),
  download: <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />,
  upload: <path d="M12 21V9m0 0 4 4m-4-4-4 4M4 3h16" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />,
  trash: <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />,
  money: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  snow: <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />,
  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2.5" />
      <path d="M2 10h20" />
    </>
  ),
  refresh: <path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4M12 16h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  arrowRight: <path d="M5 12h14m0 0-6-6m6 6-6 6" />,
  arrowLeft: <path d="M19 12H5m0 0 6-6m-6 6 6 6" />,
  arrowUp: <path d="M12 19V5m0 0-6 6m6-6 6 6" />,
  arrowDown: <path d="M12 5v14m0 0 6-6m-6 6-6-6" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6 0-10-7-10-7a18 18 0 0 1 4-4.6M9.9 5.2A9.5 9.5 0 0 1 12 5c6 0 10 7 10 7a18.3 18.3 0 0 1-2.2 3.1M2 2l20 20" />
    </>
  ),
  pin: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  phone: <path d="M6.5 3h3l1.5 5-2 1.5a13 13 0 0 0 5.5 5.5L16 13l5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 6.2 2 2 0 0 1 6 4Z" />,
  star: <path d="m12 3 2.6 5.8 6.4.7-4.8 4.3 1.3 6.2-5.5-3.2-5.5 3.2 1.3-6.2L3 9.5l6.4-.7L12 3Z" />,
  trending: (
    <>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </>
  ),
  package: (
    <>
      <path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z" />
      <path d="m3 7 9 5 9-5M12 12v10" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V6.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  unlock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V6.5a4 4 0 0 1 7.5-2" />
    </>
  ),
  home: (
    <>
      <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9Z" />
      <path d="M9 21v-7h6v7" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2.5" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </>
  ),
  sparkle: <path d="m12 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" />,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
}

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      className={cn('h-4 w-4 shrink-0', className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name] ?? ICONS.info}
    </svg>
  )
}

/* ================================= Empty ================================= */

export function Empty({
  title,
  hint,
  icon = 'info',
  action,
  compact,
}: {
  title: string
  hint?: string
  icon?: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 text-center',
        compact ? 'py-8' : 'py-14',
      )}
    >
      <div className="relative">
        <div className="absolute inset-0 rounded-2xl bg-brand-200/50 blur-xl" />
        <div className="relative rounded-2xl border border-ink-200/70 bg-white p-3.5 text-brand-500 shadow-card">
          <Icon name={icon} className="h-6 w-6" />
        </div>
      </div>
      <div>
        <p className="text-[14px] font-semibold text-ink-800">{title}</p>
        {hint && <p className="mx-auto mt-1 max-w-xs text-[12.5px] leading-relaxed text-ink-400">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

/* ================================ Skeleton =============================== */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />
}

/* ================================== Tabs ================================= */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: Array<{ value: T; label: string; count?: number }>
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cn('segmented max-w-full overflow-x-auto no-scrollbar', className)}>
      {tabs.map((tb) => {
        const active = value === tb.value
        return (
          <button
            key={tb.value}
            onClick={() => onChange(tb.value)}
            className={cn(
              'segmented-item whitespace-nowrap',
              active ? 'segmented-item-active' : 'segmented-item-idle',
            )}
          >
            {tb.label}
            {tb.count !== undefined && (
              <span
                className={cn(
                  'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular',
                  active ? 'bg-brand-500 text-white' : 'bg-ink-200/70 text-ink-500',
                )}
              >
                {tb.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ================================= Toast ================================= */

export function Toast({
  toast,
}: {
  toast: { id?: string; kind: 'success' | 'error' | 'info'; message: string } | null
}) {
  if (!toast) return null
  const cfg =
    toast.kind === 'success'
      ? { cls: 'bg-ink-950 text-white ring-white/15', icon: 'check' }
      : toast.kind === 'error'
        ? { cls: 'bg-danger-600 text-white ring-danger-400/40', icon: 'alert' }
        : { cls: 'bg-white text-ink-950 ring-ink-200', icon: 'info' }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex justify-center px-4">
      <div
        className={cn(
          'flex animate-fade-in items-center gap-2.5 rounded-full px-4 py-2.5 text-[13px] font-semibold shadow-pop ring-1 backdrop-blur-md',
          cfg.cls,
        )}
      >
        <Icon name={cfg.icon} className="h-4 w-4 shrink-0" />
        {toast.message}
      </div>
    </div>
  )
}

/* =============================== Avatar ================================= */

export function Avatar({
  name,
  src,
  size = 40,
  className,
  ring,
}: {
  name: string
  src?: string
  size?: number
  className?: string
  ring?: boolean
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  const hue = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={{ width: size, height: size }}
        className={cn('shrink-0 rounded-xl object-cover', ring && 'ring-2 ring-white', className)}
      />
    )
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.36),
        background: `linear-gradient(135deg, hsl(${hue} 55% 24%), hsl(${hue} 45% 15%))`,
        color: `hsl(${hue} 90% 78%)`,
      }}
      className={cn(
        'flex shrink-0 select-none items-center justify-center rounded-xl font-display font-bold tracking-tight',
        ring && 'ring-2 ring-white',
        className,
      )}
    >
      {initials}
    </div>
  )
}

/* ============================== Progress ================================ */

export function Progress({
  value,
  max = 100,
  tone = 'brand',
  className,
}: {
  value: number
  max?: number
  tone?: 'brand' | 'green' | 'amber' | 'red'
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))
  const tones = {
    brand: 'bg-ink-950',
    green: 'bg-ink-900',
    amber: 'bg-ink-600',
    red: 'bg-rose-500',
  }
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-ink-100', className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-500 ease-spring', tones[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/* ============================== LangToggle ============================== */

export function LangToggle({
  value,
  onChange,
  ariaLabel,
  variant = 'light',
}: {
  value: string
  onChange: (lang: 'uz' | 'ru') => void
  ariaLabel?: string
  variant?: 'light' | 'dark'
}) {
  const dark = variant === 'dark'
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? 'language'}
      className={cn(
        'flex items-center rounded-xl p-0.5',
        dark ? 'bg-white/10 ring-1 ring-white/10' : 'bg-ink-100 ring-1 ring-ink-200/70',
      )}
    >
      {(['uz', 'ru'] as const).map((l) => {
        const active = value === l
        return (
          <button
            key={l}
            type="button"
            onClick={() => onChange(l)}
            aria-pressed={active}
            className={cn(
              'rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase transition-all duration-150',
              active
                ? dark
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'bg-brand-500 text-white shadow-soft'
                : dark
                  ? 'text-white/60 hover:text-white'
                  : 'text-ink-600 hover:text-brand-700',
            )}
          >
            {l}
          </button>
        )
      })}
    </div>
  )
}
