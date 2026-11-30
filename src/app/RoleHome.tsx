import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth'

/** Rolga mos boshlang'ich sahifa */
export default function RoleHome() {
  const user = useAuthStore((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'member') return <Navigate to="/my" replace />
  if (user.role === 'trainer') return <Navigate to="/schedule" replace />
  return <Navigate to="/checkin" replace />
}
