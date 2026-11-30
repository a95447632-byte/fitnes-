import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { signupApi } from '@/api/signup'
import { ApiError } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Field, Icon, Input, LangToggle, Select } from '@/shared/ui'
import { setLang } from '@/shared/i18n'
import { cn } from '@/shared/lib/utils'
import type { Gender, Lang } from '@/shared/types'

type Contact = 'phone' | 'email'

export default function RegisterPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const [contact, setContact] = useState<Contact>('phone')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [gender, setGender] = useState<Gender>('male')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPw, setShowPw] = useState(false)

  const mutation = useMutation({
    mutationFn: () =>
      signupApi.register({
        fullName,
        phone: contact === 'phone' ? phone : undefined,
        email: contact === 'email' ? email : undefined,
        password,
        gender,
        birthDate: birthDate || undefined,
        language: i18n.language as Lang,
        consent,
      }),
    onSuccess: (res) => {
      login(res.user, res.accessToken)
      navigate('/my', { replace: true })
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const map: Record<string, string> = {
          duplicate_email: t('signup.duplicateEmail'),
          duplicate_phone: t('signup.duplicatePhone'),
          invalid_email: t('signup.invalidEmail'),
          invalid_phone: t('signup.invalidPhone'),
          invalid_name: t('signup.invalidName'),
          weak_password: t('signup.passwordShort'),
          consent_required: t('signup.consentRequired'),
          contact_required: t('signup.contactRequired'),
        }
        setError(map[e.code] ?? t('common.error'))
      } else {
        setError(t('common.error'))
      }
    },
  })

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault()
    setError(null)
    if (fullName.trim().length < 3) return setError(t('signup.invalidName'))
    if (contact === 'phone' && !phone.trim()) return setError(t('signup.phoneRequired'))
    if (contact === 'email' && !email.trim()) return setError(t('signup.emailRequired'))
    if (password.length < 8) return setError(t('signup.passwordShort'))
    if (password !== confirm) return setError(t('signup.passwordMismatch'))
    if (!consent) return setError(t('signup.consentRequired'))
    mutation.mutate()
  }

  const changeLang = (lang: Lang) => {
    setLang(lang)
    void i18n.changeLanguage(lang)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-coal-950 p-4 sm:p-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-athletic-grid opacity-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 -top-32 h-[34rem] w-[34rem] rounded-full bg-white/[0.06] blur-[130px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-32 h-[30rem] w-[30rem] rounded-full bg-white/[0.04] blur-[130px]"
      />

      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl border border-brand-500/30 bg-white shadow-pop md:grid md:grid-cols-12">
        {/* Hero Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-coal-950 p-9 text-white md:col-span-5 md:flex">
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
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {t('portal.title')}
            </div>
            <h2 className="display-head text-balance text-[32px] leading-[1.1] text-white">
              {t('signup.heroTitle')}
            </h2>
            <ul className="space-y-3 text-[13.5px] text-ink-300">
              {[t('signup.hero1'), t('signup.hero2'), t('signup.hero3'), t('signup.hero4')].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                    <Icon name="check" className="h-3 w-3" />
                  </span>
                  <span className="leading-snug">{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-[11px] font-medium text-ink-400">
            <span>{t('app.name')} · 2026</span>
            <span className="font-semibold text-white">{t('portal.joinTheClub')}</span>
          </div>
        </div>

        {/* Form */}
        <div className="p-7 sm:p-10 md:col-span-7">
          <div className="mb-6 flex items-start justify-between">
            <div>
              <h1 className="display-head text-2xl text-ink-900">{t('signup.title')}</h1>
              <p className="mt-1 text-sm text-ink-500">{t('signup.subtitle')}</p>
            </div>
            <LangToggle
              value={i18n.language}
              onChange={changeLang}
              ariaLabel={t('common.language')}
            />
          </div>

          <form onSubmit={submit} className="space-y-3.5">
            <Field label={t('signup.fullName')} required>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('signup.fullNamePlaceholder')}
                autoFocus
                autoComplete="name"
              />
            </Field>

            <div>
              <div className="mb-2 flex rounded-xl border border-brand-500/25 bg-ink-100/70 p-1">
                {(['phone', 'email'] as Contact[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setContact(c)
                      setError(null)
                    }}
                    className={cn(
                      'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold transition-all',
                      contact === c
                        ? 'bg-brand-500 text-white shadow-soft'
                        : 'text-ink-500 hover:text-ink-900',
                    )}
                  >
                    <Icon name={c === 'phone' ? 'phone' : 'mail'} className="h-3.5 w-3.5" />
                    {c === 'phone' ? t('signup.tabPhone') : t('signup.tabEmail')}
                  </button>
                ))}
              </div>

              {contact === 'phone' ? (
                <Field label={t('signup.phone')} required hint="+998XXXXXXXXX">
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                </Field>
              ) : (
                <Field label={t('signup.email')} required hint={t('signup.emailHint')}>
                  <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                  />
                </Field>
              )}
            </div>

            <Field label={t('signup.password')} required hint={t('signup.passwordHint')}>
              <div className="relative">
                <Input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                  tabIndex={-1}
                >
                  <Icon name={showPw ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                </button>
              </div>
            </Field>

            <Field label={t('signup.confirmPassword')} required>
              <Input
                type={showPw ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('signup.birthDate')}>
                <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
              </Field>
              <Field label={t('signup.gender')}>
                <Select value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
                  <option value="male">{t('signup.male')}</option>
                  <option value="female">{t('signup.female')}</option>
                </Select>
              </Field>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-brand-500/25 px-3.5 py-2.5 transition hover:border-brand-500/60 hover:bg-brand-50/30">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-brand-500/40 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs leading-snug text-ink-600">{t('signup.consent')}</span>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-2sm text-danger-700">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={mutation.isPending}>
              {mutation.isPending ? t('signup.submitting') : t('signup.submit')}
            </Button>
          </form>

          <div className="mt-5 border-t border-ink-100 pt-4 text-center">
            <p className="text-2sm text-ink-500">
              {t('signup.haveAccount')}{' '}
              <Link to="/login" className="font-semibold text-brand-600 hover:underline">
                {t('signup.login')}
              </Link>
            </p>
            <p className="mt-1.5 text-2xs text-ink-400">{t('signup.staffNote')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
