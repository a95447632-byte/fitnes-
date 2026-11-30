import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { importApi, settingsApi } from '@/api/client'
import ProductsTab from '@/features/products/ProductsTab'
import type { ImportRow } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { Badge, Button, Card, CardHeader, Empty, Field, Icon, Input, Modal, Select, Skeleton, Tabs, Textarea } from '@/shared/ui'
import { PageHeader } from '@/shared/ui/PageHeader'
import { fmtDateTime } from '@/shared/lib/date'
import type { ImportPreview, Lang, Role, Settings, User } from '@/shared/types'

type TabKey = 'business' | 'users' | 'products' | 'import' | 'audit'

export default function SettingsPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<TabKey>('business')

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={t('navGroup.system')}
        icon={<Icon name="settings" className="h-5 w-5" />}
        title={t('settings.title')}
      />
      <Tabs
        className="mb-3"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'business', label: t('settings.tabBusiness') },
          { value: 'users', label: t('settings.tabUsers') },
          { value: 'products', label: t('pos.manage') },
          { value: 'import', label: t('settings.tabImport') },
          { value: 'audit', label: t('settings.tabAudit') },
        ]}
      />
      {tab === 'business' && <BusinessTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'products' && <ProductsTab />}
      {tab === 'import' && <ImportTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  )
}

function BusinessTab() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const { data } = useQuery({ queryKey: ['settings'], queryFn: () => settingsApi.get() })
  const [draft, setDraft] = useState<Partial<Settings>>({})

  const current: Settings | undefined = data ? { ...data, ...draft } : undefined

  const save = useMutation({
    mutationFn: (patch: Partial<Settings>) => settingsApi.update(patch, user),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings'] })
      void qc.invalidateQueries({ queryKey: ['members'] })
      pushToast('success', t('settings.saved'))
      setDraft({})
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  if (!current) return <Skeleton className="h-64 w-full" />

  const num = (key: keyof Settings, label: string, hint?: string, suffix?: string) => (
    <Field label={label} hint={hint}>
      <div className="relative">
        <Input
          type="number"
          value={String(current[key] ?? '')}
          onChange={(e) => setDraft({ ...draft, [key]: Number(e.target.value) })}
          className={suffix ? 'pr-12' : undefined}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-2xs text-ink-400">{suffix}</span>}
      </div>
    </Field>
  )

  return (
    <Card className="p-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={t('settings.clubName')} className="sm:col-span-2">
          <Input value={current.clubName} onChange={(e) => setDraft({ ...draft, clubName: e.target.value })} />
        </Field>

        {num('expiringDays', t('settings.expiringDays'), t('settings.expiring'), t('common.days'))}
        {num('expiringVisits', t('settings.expiringVisits'), t('settings.expiring'), t('common.visits'))}
        {num('receptionDiscountLimit', t('settings.receptionDiscount'), t('settings.hintDiscount'), '%')}
        {num('debtTermDays', t('settings.debtTerm'), t('settings.hintDebt'), t('common.days'))}
        {num('debtAllowPercent', t('settings.debtAllow'), t('checkin.yellow'), '%')}
        {num('repeatVisitHours', t('settings.repeatVisit'), t('settings.hintRepeat'), t('common.hours'))}
        {num('freezeMinDays', t('settings.freezeMin'), undefined, t('common.days'))}
        {num('freezeMaxDays', t('settings.freezeMax'), undefined, t('common.days'))}
        {num('freezeTotalDays', t('settings.freezeTotal'), undefined, t('common.days'))}
        {num('autoCheckoutHours', t('settings.autoCheckout'), t('settings.hintAutoCheckout'), t('common.hours'))}
        {num('firstVisitWaitDays', t('settings.firstVisitWait'), t('subscriptions.startFirstVisit'), t('common.days'))}

        <Field label={t('settings.receiptDisclaimer')} className="sm:col-span-2">
          <Textarea
            value={current.receiptDisclaimer}
            onChange={(e) => setDraft({ ...draft, receiptDisclaimer: e.target.value })}
            rows={2}
          />
        </Field>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-2xs text-ink-400">
          {Object.keys(draft).length > 0 ? `${Object.keys(draft).length} ${t('common.rows')}` : t('settings.tabBusiness')}
        </p>
        <Button onClick={() => save.mutate(draft)} loading={save.isPending} disabled={!Object.keys(draft).length}>
          {t('common.save')}
        </Button>
      </div>
    </Card>
  )
}

function UsersTab() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const [open, setOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const { data, isLoading } = useQuery({ queryKey: ['users'], queryFn: () => settingsApi.users(user) })

  const toggle = useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      settingsApi.toggleUser(vars.id, vars.isActive, user),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['users'] }),
    onError: (e: Error) => pushToast('error', e.message),
  })

  const reset = useMutation({
    mutationFn: (vars: { id: string; password: string }) =>
      settingsApi.setPassword(vars.id, vars.password, user),
    onSuccess: () => {
      pushToast('success', t('common.saved'))
      setResetTarget(null)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('settings.tabUsers')}
        action={
          <Button size="sm" onClick={() => setOpen(true)} icon={<Icon name="plus" className="h-3.5 w-3.5" />}>
            {t('settings.users.new')}
          </Button>
        }
      />
      {isLoading ? (
        <div className="space-y-2 p-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink-100 bg-ink-50/60 text-2xs uppercase tracking-wide text-ink-500">
                <th className="px-4 py-2 font-semibold">{t('settings.users.fullName')}</th>
                <th className="px-3 py-2 font-semibold">{t('settings.users.login')}</th>
                <th className="px-3 py-2 font-semibold">{t('settings.users.role')}</th>
                <th className="px-3 py-2 font-semibold">{t('settings.users.active')}</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {(data ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-medium text-ink-900">{u.fullName}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-ink-600">{u.login}</td>
                  <td className="px-3 py-2.5">
                    <Badge tone="brand">{t(`roles.${u.role}`)}</Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={u.isActive ? 'green' : 'gray'}>{u.isActive ? t('common.yes') : t('common.no')}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setResetTarget(u)}
                        className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 hover:bg-ink-50"
                      >
                        {t('settings.users.resetPassword')}
                      </button>
                      <button
                        onClick={() => toggle.mutate({ id: u.id, isActive: !u.isActive })}
                        disabled={u.id === user.id}
                        className="rounded-lg border border-ink-200 px-2 py-1 text-2xs font-medium text-ink-600 hover:bg-ink-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {u.isActive ? t('settings.users.block') : t('settings.users.unblock')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <NewUserModal
        open={open}
        onClose={() => setOpen(false)}
        onSaved={() => {
          void qc.invalidateQueries({ queryKey: ['users'] })
          pushToast('success', t('common.saved'))
        }}
      />

      {resetTarget && (
        <ResetPasswordModal
          user={resetTarget}
          loading={reset.isPending}
          onClose={() => setResetTarget(null)}
          onSubmit={(password) => reset.mutate({ id: resetTarget.id, password })}
        />
      )}
    </Card>
  )
}

function ResetPasswordModal({
  user,
  onClose,
  onSubmit,
  loading,
}: {
  user: User
  onClose: () => void
  onSubmit: (password: string) => void
  loading: boolean
}) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title={t('settings.users.resetPassword')}
      subtitle={user.fullName}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => onSubmit(password)} loading={loading} disabled={password.length < 8}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <Field label={t('settings.users.password')} required hint={t('common.minChars')}>
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </Field>
    </Modal>
  )
}

function NewUserModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [fullName, setFullName] = useState('')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('reception')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () =>
      settingsApi.createUser({ fullName: fullName.trim(), login: login.trim(), password, role }, user),
    onSuccess: () => {
      onSaved()
      onClose()
      setFullName('')
      setLogin('')
      setPassword('')
      setError(null)
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('settings.users.new')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            onClick={() => mutation.mutate()}
            loading={mutation.isPending}
            disabled={!fullName.trim() || !login.trim() || password.length < 8}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label={t('settings.users.fullName')} required>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label={t('settings.users.login')} required>
          <Input value={login} onChange={(e) => setLogin(e.target.value)} />
        </Field>
        <Field label={t('settings.users.password')} required hint={t('common.minChars')}>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label={t('settings.users.role')}>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="director">{t('roles.director')}</option>
            <option value="reception">{t('roles.reception')}</option>
            <option value="trainer">{t('roles.trainer')}</option>
          </Select>
        </Field>
        {error && <p className="text-xs font-medium text-danger-600">{error}</p>}
      </div>
    </Modal>
  )
}

function ImportTab() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const qc = useQueryClient()
  const pushToast = useUiStore((s) => s.pushToast)
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)

  const downloadTemplate = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet([
      { 'F.I.O': 'Karimov Aziz', Telefon: '+998901234567', Tarif: 'Oylik standart', Boshlanish: '2026-01-01', Tugash: '2026-01-31', Qarz: 0 },
    ])
    XLSX.utils.book_append_sheet(wb, ws, 'Members')
    XLSX.writeFile(wb, 'import-template.xlsx')
  }

  const parseFile = async (file: File) => {
    // `xlsx@0.18.5` da prototip ifloslanishi/ReDoS zaifliklari bor va npm'da
    // tuzatilgan versiya yo'q. Shuning uchun kirishni qat'iy cheklaymiz.
    const MAX_FILE_BYTES = 2 * 1024 * 1024
    const MAX_ROWS = 2000
    if (file.size > MAX_FILE_BYTES) {
      pushToast('error', t('settings.importTooLarge'))
      return
    }
    const XLSX = await import('xlsx')
    setFileName(file.name)
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array', sheetRows: MAX_ROWS + 1 })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
    if (rows.length > MAX_ROWS) {
      pushToast('error', t('settings.importTooManyRows'))
      return
    }
    const mapped: ImportRow[] = rows.map((r, i) => ({
      row: i + 2,
      fullName: String(r['F.I.O'] ?? r['Ф.И.О'] ?? r.fullName ?? ''),
      phone: String(r['Telefon'] ?? r['Телефон'] ?? r.phone ?? ''),
      tariffName: String(r['Tarif'] ?? r['Тариф'] ?? r.tariff ?? '') || undefined,
      startDate: String(r['Boshlanish'] ?? r['Начало'] ?? r.start ?? '') || undefined,
      endDate: String(r['Tugash'] ?? r['Конец'] ?? r.end ?? '') || undefined,
      debt: Number(r['Qarz'] ?? r['Долг'] ?? r.debt ?? 0),
    }))
    setPreview(importApi.validate(mapped))
  }

  const commit = useMutation({
    mutationFn: (p: ImportPreview) => importApi.commit(p, user),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['members'] })
      pushToast('success', t('settings.import.imported', { count: res.imported, errors: res.errors }))
      setPreview(null)
      setFileName(null)
    },
    onError: (e: Error) => pushToast('error', e.message),
  })

  const downloadErrors = async () => {
    if (!preview) return
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(preview.errors), 'Errors')
    XLSX.writeFile(wb, 'import-errors.xlsx')
  }

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={downloadTemplate} icon={<Icon name="download" className="h-4 w-4" />}>
            {t('settings.import.download')}
          </Button>
          <Button onClick={() => fileRef.current?.click()} icon={<Icon name="upload" className="h-4 w-4" />}>
            {t('settings.import.choose')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void parseFile(f)
            }}
          />
          {fileName && <span className="text-xs text-ink-500">{fileName}</span>}
        </div>
        <p className="mt-2 text-2xs text-ink-400">
          {t('settings.import.hintPhone')} · 5 {t('settings.import.errors').toLowerCase()} → qolganlari yuklanadi
        </p>
      </Card>

      {preview && (
        <Card className="overflow-hidden">
          <CardHeader
            title={t('settings.import.preview')}
            subtitle={`${t('settings.import.valid')}: ${preview.valid} / ${preview.total}`}
            action={
              <div className="flex gap-1.5">
                {preview.errors.length > 0 && (
                  <Button size="sm" variant="outline" onClick={downloadErrors} icon={<Icon name="download" className="h-3.5 w-3.5" />}>
                    {t('settings.import.errorFile')}
                  </Button>
                )}
                <Button size="sm" onClick={() => commit.mutate(preview)} loading={commit.isPending} disabled={preview.valid === 0}>
                  {t('settings.import.confirm')}
                </Button>
              </div>
            }
          />
          <div className="grid grid-cols-3 divide-x divide-ink-100 border-b border-ink-100">
            <div className="px-4 py-2.5">
              <p className="text-2xs text-ink-400">{t('settings.import.total')}</p>
              <p className="tabular text-lg font-bold text-ink-900">{preview.total}</p>
            </div>
            <div className="px-4 py-2.5">
              <p className="text-2xs text-ink-400">{t('settings.import.valid')}</p>
              <p className="tabular text-lg font-bold text-success-600">{preview.valid}</p>
            </div>
            <div className="px-4 py-2.5">
              <p className="text-2xs text-ink-400">{t('settings.import.errors')}</p>
              <p className="tabular text-lg font-bold text-danger-600">{preview.errors.length}</p>
            </div>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-left text-2sm">
              <thead className="sticky top-0 bg-ink-50">
                <tr className="text-3xs uppercase tracking-wide text-ink-500">
                  <th className="px-3 py-1.5">{t('settings.import.row')}</th>
                  <th className="px-3 py-1.5">{t('common.fullName')}</th>
                  <th className="px-3 py-1.5">{t('common.phone')}</th>
                  <th className="px-3 py-1.5">{t('common.status')}</th>
                  <th className="px-3 py-1.5">{t('settings.import.message')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {preview.rows.map((r) => (
                  <tr key={r.row} className={r.status === 'ok' ? '' : 'bg-danger-50/40'}>
                    <td className="px-3 py-1.5 font-mono text-ink-400">{r.row}</td>
                    <td className="px-3 py-1.5 font-medium text-ink-800">{r.fullName || '—'}</td>
                    <td className="px-3 py-1.5 font-mono text-ink-600">{r.phone || '—'}</td>
                    <td className="px-3 py-1.5">
                      <Badge tone={r.status === 'ok' ? 'green' : r.status === 'duplicate' ? 'yellow' : 'red'}>
                        {t(`settings.import.status_${r.status}`)}
                      </Badge>
                    </td>
                    <td className="px-3 py-1.5 text-2xs text-ink-500">{r.messages.join('; ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

function AuditTab() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const [query, setQuery] = useState('')
  const { data, isLoading } = useQuery({ queryKey: ['audit'], queryFn: () => settingsApi.audit(user) })

  const filtered = (data ?? []).filter((l) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      l.userName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.entityType.toLowerCase().includes(q)
    )
  })

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('settings.tabAudit')}
        subtitle={t('settings.audit.readOnly')}
        action={
          <div className="relative w-56">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('common.search')} className="h-8 pl-9 text-xs" />
          </div>
        }
      />
      {isLoading ? (
        <div className="space-y-2 p-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : !filtered.length ? (
        <Empty title={t('common.empty')} icon="info" />
      ) : (
        <div className="max-h-[32rem] overflow-auto">
          <table className="w-full text-left text-2sm">
            <thead className="sticky top-0 bg-ink-50">
              <tr className="text-3xs uppercase tracking-wide text-ink-500">
                <th className="px-3 py-2">{t('settings.audit.time')}</th>
                <th className="px-3 py-2">{t('settings.audit.user')}</th>
                <th className="px-3 py-2">{t('settings.audit.action')}</th>
                <th className="px-3 py-2">{t('settings.audit.newValue')}</th>
                <th className="px-3 py-2">{t('settings.audit.ip')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap px-3 py-1.5 text-ink-500">{fmtDateTime(l.createdAt)}</td>
                  <td className="px-3 py-1.5 font-medium text-ink-800">{l.userName}</td>
                  <td className="px-3 py-1.5">
                    <Badge tone={l.action.includes('failed') ? 'red' : l.action.includes('void') || l.action.includes('refund') ? 'yellow' : 'gray'}>
                      {l.action}
                    </Badge>
                  </td>
                  <td className="max-w-[16rem] truncate px-3 py-1.5 text-ink-600">{l.newValue ?? '—'}</td>
                  <td className="px-3 py-1.5 font-mono text-2xs text-ink-400">{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

export type { User, Lang }

