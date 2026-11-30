import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'
import { authApi, ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Field, Icon, Input, LangToggle } from '@/shared/ui'
import { setLang } from '@/shared/i18n'
import type { Lang } from '@/shared/types'

const schema = z.object({
  login: z.string().min(1),
  password: z.string().min(8),
})

type FormValues = z.infer<typeof schema>

const DEMO = [
  { login: 'director', password: 'director123', role: 'director' },
  { login: 'reception', password: 'reception123', role: 'reception' },
  { login: 'trainer', password: 'trainer123', role: 'trainer' },
  { login: 'member1', password: 'member123', role: 'member' },
]

export default function LoginPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const [error, setError] = useState<string | null>(null)
  const [attempts, setAttempts] = useState(5)
  const [showPw, setShowPw] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { login: '', password: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: FormValues) => authApi.login(values.login, values.password),
    onSuccess: (res) => {
      login(res.user, res.accessToken)
      const dest =
        res.user.role === 'member' ? '/my' : res.user.role === 'trainer' ? '/schedule' : '/checkin'
      navigate(dest, { replace: true })
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'login_locked') {
        setError(t('login.errorLocked'))
        setAttempts(0)
      } else {
        setAttempts((a) => Math.max(0, a - 1))
        setError(t('login.errorInvalid'))
      }
    },
  })

  const onSubmit = (values: FormValues) => {
    setError(null)
    mutation.mutate(values)
  }

  const fill = (login: string, password: string) => {
    setValue('login', login)
    setValue('password', password)
    setError(null)
    mutation.mutate({ login, password })
  }

  const changeLang = (lang: Lang) => {
    setLang(lang)
    void i18n.changeLanguage(lang)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-coal-950 p-4 sm:p-6">
      {/* Ambient mesh backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-athletic-grid opacity-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 -top-32 h-[34rem] w-[34rem] rounded-full bg-white/[0.06] blur-[130px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-32 h-[30rem] w-[30rem] rounded-full bg-white/[0.04] blur-[130px]"
      />

      <div className="relative z-10 grid w-full max-w-[66rem] overflow-hidden rounded-3xl border border-brand-500/30 bg-white shadow-pop md:grid-cols-12">
        {/* ================= HERO PANEL ================= */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-coal-950 p-10 text-white md:col-span-5 md:flex">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-hero-glow" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-athletic-grid opacity-30" />

          <div className="relative flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-ink-950 shadow-soft">
              <Icon name="dumbbell" className="h-5 w-5" />
            </div>
            <div>
              <p className="display-head text-[17px] leading-none text-white">{t('app.club')}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                {t('app.name')}
              </p>
            </div>
          </div>

          <div className="relative space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <span className="dot-live text-white" aria-hidden>
                <span className="h-2 w-2 rounded-full bg-white" />
              </span>
              {t('login.heroBadge')}
            </div>

            <h2 className="display-head text-balance text-[34px] leading-[1.08] text-white">
              {t('login.heroTitle1')}{' '}
              <span className="bg-gradient-to-r from-white to-ink-400 bg-clip-text text-transparent">
                {t('login.heroTitle2')}
              </span>
            </h2>

            <ul className="space-y-3 text-[13.5px] text-ink-300">
              {[t('login.hero1'), t('login.hero2'), t('login.hero3'), t('login.hero4')].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                    <Icon name="check" className="h-3 w-3" />
                  </span>
                  <span className="leading-snug">{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 backdrop-blur-sm">
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink-400">since 2026</p>
              <p className="display-head mt-0.5 text-[13px] text-white">OLYMP FITNESS CLUB</p>
            </div>
            <span className="tabular rounded-full bg-white/10 px-2.5 py-1 font-mono text-[12px] font-semibold text-white">
              06:00–23:59
            </span>
          </div>
        </div>

        {/* ================= FORM PANEL ================= */}
        <div className="relative p-7 sm:p-10 md:col-span-7">
          <div className="mb-7 flex items-start justify-between gap-4">
            <div>
              <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-500">
                <span className="h-1.5 w-1.5 rounded-full bg-ink-900" aria-hidden />
                {t('login.subtitle')}
              </p>
              <h1 className="display-head text-[26px] leading-tight text-ink-900 sm:text-[30px]">
                {t('login.title')}
              </h1>
            </div>
            <LangToggle
              value={i18n.language}
              onChange={changeLang}
              ariaLabel={t('common.language')}
            />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Field label={t('login.identifier')} error={errors.login && t('common.required')}>
              <Input
                {...register('login')}
                placeholder={t('login.identifierPlaceholder')}
                autoComplete="username"
                invalid={!!errors.login}
                autoFocus
                className="h-11"
              />
            </Field>
            <Field
              label={t('login.password')}
              error={errors.password && t('common.minChars')}
              hint={!errors.password ? t('common.minChars') : undefined}
            >
              <div className="relative">
                <Input
                  {...register('password')}
                  type={showPw ? 'text' : 'password'}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  invalid={!!errors.password}
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Parolni yashirish' : 'Parolni ko‘rish'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-900"
                >
                  <Icon name={showPw ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                </button>
              </div>
            </Field>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-2sm text-danger-700">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">{error}</p>
                  {attempts > 0 && attempts < 5 && (
                    <p className="mt-0.5 text-xs text-danger-600">
                      {t('login.attemptsLeft', { count: attempts })}
                    </p>
                  )}
                </div>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={mutation.isPending}>
              {t('login.submit')}
            </Button>
          </form>

          {/* Ro'yxatdan o'tish */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-500/25 bg-ink-50 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink-900">{t('login.registerHint')}</p>
              <p className="mt-0.5 text-[11.5px] text-ink-500">{t('login.staffHint')}</p>
            </div>
            <Link
              to="/register"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 py-2 text-[12px] font-semibold text-white shadow-soft transition hover:bg-brand-600"
            >
              {t('login.register')}
              <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Demo hisoblar */}
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">
              {t('login.demoTitle')}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO.map((d) => (
                <button
                  key={d.login}
                  type="button"
                  onClick={() => fill(d.login, d.password)}
                  disabled={mutation.isPending}
                  className="group flex items-center justify-between rounded-xl border border-brand-500/25 bg-ink-50/50 px-3.5 py-2.5 text-left transition-all hover:border-brand-500 hover:bg-brand-50/50 disabled:opacity-50"
                >
                  <span className="font-mono text-[12px] font-semibold text-ink-700">{d.login}</span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-ink-600 ring-1 ring-brand-500/25 transition group-hover:bg-brand-500 group-hover:text-white group-hover:ring-brand-500">
                    {t(`roles.${d.role}`)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
