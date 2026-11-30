import type { MemberListItem } from '@/api/client'

/** A'zo statusi → `subscriptions.status.*` tarjima kaliti */
export function statusKey(status: string): string {
  if (status === 'no_sub') return 'noSub'
  if (status === 'expiring' || status === 'debtor') return 'active'
  return status
}

/** Tanlangan a'zolarni Excel'ga eksport qilish (lazy xlsx) */
export function exportMembers(items: MemberListItem[], t: (k: string) => string) {
  void import('xlsx').then((XLSX) => {
    const rows = items.map((i) => ({
      [t('members.col_fio')]: i.member.fullName,
      [t('members.col_phone')]: i.member.phone,
      [t('members.col_tariff')]: i.tariffName ?? '',
      [t('members.col_until')]: i.endDate ?? '',
      [t('members.col_visits')]: i.visitsLeft ?? '',
      [t('members.col_debt')]: i.debt,
      [t('members.col_status')]:
        i.status === 'no_sub' || i.status === 'expired'
          ? t('members.statusNoSub')
          : t(`subscriptions.status.${statusKey(i.status)}`),
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Members')
    XLSX.writeFile(wb, `members-${new Date().toISOString().slice(0, 10)}.xlsx`)
  })
}
