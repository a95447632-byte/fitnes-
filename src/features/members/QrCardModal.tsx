import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { Button, Modal } from '@/shared/ui'
import type { Member } from '@/shared/types'

/** A'zo kartasi uchun QR — check-in skanerida o'qiladi (cardUid) */
export default function QrCardModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const { t } = useTranslation()
  const value = member.cardUid ?? member.id
  return (
    <Modal
      open
      onClose={onClose}
      title={t('members.card.qr')}
      subtitle={member.fullName}
      size="sm"
      footer={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-inset ring-ink-200">
          <QRCodeSVG value={value} size={208} level="M" includeMargin />
        </div>
        <p className="font-mono text-2sm font-semibold text-ink-800">{value}</p>
        <p className="text-center text-2xs text-ink-400">{t('members.card.qrHint')}</p>
      </div>
    </Modal>
  )
}
