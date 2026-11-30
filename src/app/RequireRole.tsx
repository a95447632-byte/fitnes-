import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth'
import type { Role } from '@/shared/types'

/**
 * Route darajasidagi rol guard.
 * MUHIM: tanlanmagan rol uchun `/no-access`ga yuboriladi, lekin `/no-access`
 * sahifasi guard'siz bo'lishi shart (aks holda cheksiz redirect bo'ladi).
 * Mijoz (member) har doim o'z kabinetiga qaytariladi.
 */
export default function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={user.role === 'member' ? '/my' : '/no-access'} replace />
  }
  return <>{children}</>
}
