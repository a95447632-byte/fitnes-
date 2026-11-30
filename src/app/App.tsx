import { Navigate, Route, Routes } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth'
import { useUiStore } from '@/store/ui'
import { DB_KEY, syncFromStorage } from '@/api/db'
import { Spinner, Toast } from '@/shared/ui'
import AppLayout from '@/app/AppLayout'
import RequireRole from '@/app/RequireRole'
import RoleHome from '@/app/RoleHome'
import PortalLayout from '@/app/PortalLayout'

const LoginPage = lazy(() => import('@/pages/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/RegisterPage'))
const CheckinPage = lazy(() => import('@/pages/CheckinPage'))
const MembersPage = lazy(() => import('@/pages/MembersPage'))
const MemberDetailPage = lazy(() => import('@/pages/MemberDetailPage'))
const TariffsPage = lazy(() => import('@/pages/TariffsPage'))
const CashboxPage = lazy(() => import('@/pages/CashboxPage'))
const PosPage = lazy(() => import('@/pages/PosPage'))
const SaleReceiptPage = lazy(() => import('@/pages/SaleReceiptPage'))
const TrainerClientsPage = lazy(() => import('@/pages/TrainerClientsPage'))
const ExpensesPage = lazy(() => import('@/pages/ExpensesPage'))
const SchedulePage = lazy(() => import('@/pages/SchedulePage'))
const TrainersPage = lazy(() => import('@/pages/TrainersPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const ApprovalsPage = lazy(() => import('@/pages/ApprovalsPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const ReceiptPage = lazy(() => import('@/pages/ReceiptPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))
const NoAccessPage = lazy(() => import('@/pages/NoAccessPage'))
const PortalHomePage = lazy(() => import('@/pages/portal/PortalHomePage'))
const PortalSubscriptionPage = lazy(() => import('@/pages/portal/PortalSubscriptionPage'))
const PortalPaymentsPage = lazy(() => import('@/pages/portal/PortalPaymentsPage'))
const PortalVisitsPage = lazy(() => import('@/pages/portal/PortalVisitsPage'))
const PortalTariffsPage = lazy(() => import('@/pages/portal/PortalTariffsPage'))
const PortalSchedulePage = lazy(() => import('@/pages/portal/PortalSchedulePage'))
const PortalProfilePage = lazy(() => import('@/pages/portal/PortalProfilePage'))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="h-7 w-7 text-brand-600" />
    </div>
  )
}

export default function App() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const isExpired = useAuthStore((s) => s.isExpired)
  const touch = useAuthStore((s) => s.touch)
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const toast = useUiStore((s) => s.toast)
  const pushToast = useUiStore((s) => s.pushToast)
  const qc = useQueryClient()

  // Boshqa tab bazani o'zgartirsa — keshni yangilab, ma'lumotni qayta so'raymiz.
  // Aks holda ikkinchi tab eski nusxani ko'rib, ustiga yozib yuboradi.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== DB_KEY) return
      if (syncFromStorage()) void qc.invalidateQueries()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [qc])

  // 12 soatlik faolsizlikdan keyin sessiya yopiladi
  useEffect(() => {
    const events = ['click', 'keydown', 'mousemove', 'touchstart']
    let last = 0
    const onActivity = () => {
      const now = Date.now()
      if (now - last < 30_000) return
      last = now
      touch()
    }
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }))
    const timer = setInterval(() => {
      if (isExpired()) logout()
      // Rol/blok holati DB'da o'zgargan bo'lishi mumkin — qayta o'qiymiz
      else refreshUser()
    }, 60_000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity))
      clearInterval(timer)
    }
  }, [touch, isExpired, logout, refreshUser])

  // localStorage kvotasi to'lganda foydalanuvchiga xabar
  useEffect(() => {
    const onPersistError = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      pushToast('error', detail || 'Ma’lumot saqlanmadi')
    }
    window.addEventListener('fitcrm:persist-error', onPersistError)
    return () => window.removeEventListener('fitcrm:persist-error', onPersistError)
  }, [pushToast])

  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route
            path="/login"
            element={
              user ? (
                <Navigate
                  to={user.role === 'member' ? '/my' : user.role === 'trainer' ? '/schedule' : '/checkin'}
                  replace
                />
              ) : (
                <LoginPage />
              )
            }
          />
          {/* Mijoz o'zi ro'yxatdan o'tadi — ochiq sahifa */}
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/print/sale/:id"
            element={
              <RequireRole roles={['director', 'reception', 'member']}>
                <SaleReceiptPage />
              </RequireRole>
            }
          />

          <Route
            path="/print/receipt/:id"
            element={
              <RequireRole roles={['director', 'reception', 'member']}>
                <ReceiptPage />
              </RequireRole>
            }
          />

          {/* MUHIM: /no-access guard'siz — aks holda cheksiz redirect bo'ladi */}
          <Route
            path="/no-access"
            element={
              user ? (
                user.role === 'member' ? (
                  <Navigate to="/my" replace />
                ) : (
                  <AppLayout />
                )
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<NoAccessPage />} />
          </Route>

          <Route
            element={
              <RequireRole roles={['director', 'reception', 'trainer']}>
                <AppLayout />
              </RequireRole>
            }
          >
            <Route path="/checkin" element={<RequireRole roles={['director', 'reception']}><CheckinPage /></RequireRole>} />
            <Route path="/members" element={<RequireRole roles={['director', 'reception']}><MembersPage /></RequireRole>} />
            <Route path="/members/:id" element={<RequireRole roles={['director', 'reception']}><MemberDetailPage /></RequireRole>} />
            <Route path="/tariffs" element={<RequireRole roles={['director', 'reception']}><TariffsPage /></RequireRole>} />
            <Route path="/cashbox" element={<RequireRole roles={['director', 'reception']}><CashboxPage /></RequireRole>} />
            <Route path="/pos" element={<RequireRole roles={['director', 'reception']}><PosPage /></RequireRole>} />
            <Route path="/my-clients" element={<RequireRole roles={['trainer']}><TrainerClientsPage /></RequireRole>} />
            <Route path="/expenses" element={<RequireRole roles={['director']}><ExpensesPage /></RequireRole>} />
            <Route path="/schedule" element={<RequireRole roles={['director', 'reception', 'trainer']}><SchedulePage /></RequireRole>} />
            <Route path="/trainers" element={<RequireRole roles={['director']}><TrainersPage /></RequireRole>} />
            <Route path="/reports" element={<RequireRole roles={['director']}><ReportsPage /></RequireRole>} />
            <Route path="/approvals" element={<RequireRole roles={['director']}><ApprovalsPage /></RequireRole>} />
            <Route path="/settings" element={<RequireRole roles={['director']}><SettingsPage /></RequireRole>} />
            <Route path="/" element={<RoleHome />} />
          </Route>

          {/* ---------- Mijoz (a'zo) kabineti ---------- */}
          <Route
            element={
              <RequireRole roles={['member']}>
                <PortalLayout />
              </RequireRole>
            }
          >
            <Route path="/my" element={<PortalHomePage />} />
            <Route path="/my/subscription" element={<PortalSubscriptionPage />} />
            <Route path="/my/payments" element={<PortalPaymentsPage />} />
            <Route path="/my/visits" element={<PortalVisitsPage />} />
            <Route path="/my/tariffs" element={<PortalTariffsPage />} />
            <Route path="/my/schedule" element={<PortalSchedulePage />} />
            <Route path="/my/profile" element={<PortalProfilePage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <Toast toast={toast} />
    </>
  )
}
