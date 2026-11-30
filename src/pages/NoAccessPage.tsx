import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Icon } from '@/shared/ui'
import { useAuthStore } from '@/store/auth'

export default function NoAccessPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const home = user?.role === 'trainer' ? '/schedule' : '/checkin'

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-2xl bg-white p-4 text-ink-300 shadow-card">
        <Icon name="pin" className="h-8 w-8" />
      </div>
      <div>
        <h1 className="text-lg font-bold text-ink-900">{t('common.noAccess')}</h1>
        <p className="mt-1 max-w-sm text-sm text-ink-500">
          {t('roles.' + (user?.role ?? 'reception'))} — {t('common.noAccessHint')}
        </p>
      </div>
      <Link to={home}>
        <Button variant="outline" icon={<Icon name="arrowLeft" className="h-4 w-4" />}>
          {t('common.back')}
        </Button>
      </Link>
    </div>
  )
}
