import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Icon } from '@/shared/ui'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-50 p-6 text-center">
      <div className="rounded-2xl bg-white p-4 text-ink-300 shadow-card">
        <Icon name="alert" className="h-8 w-8" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-ink-900">404</h1>
        <p className="mt-1 text-sm text-ink-500">{t('common.noAccess')}</p>
      </div>
      <Link to="/checkin">
        <Button variant="outline" icon={<Icon name="arrowLeft" className="h-4 w-4" />}>
          {t('common.back')}
        </Button>
      </Link>
    </div>
  )
}
