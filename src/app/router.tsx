import { lazy, Suspense, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Route, Routes, useLocation } from 'react-router-dom'
import App from '../App'
import { LoginPage, RegisterPage, ForgotPasswordPage, PreviewPage, NotFoundPage, GuestRoute, ProtectedRoute, useRestoreSession } from '../features/auth'
import { VerifyEmailPage } from '../features/auth/pages/VerifyEmailPage'
import { ConfirmEmailPage } from '../features/auth/pages/ConfirmEmailPage'
import { CheckEmailPage } from '../features/auth/pages/CheckEmailPage'
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage'

function memberPage(name: keyof typeof import('./memberPages')) {
  return lazy(async () => ({ default: (await import('./memberPages'))[name] }))
}

const AppShell = memberPage('AppShell')
const HomePage = memberPage('HomePage')
const ChatPage = memberPage('ChatPage')
const SavedPage = memberPage('SavedPage')
const ProfilePage = memberPage('ProfilePage')
const SettingsPage = memberPage('SettingsPage')
const PublicProfilePage = memberPage('PublicProfilePage')
const FriendsPage = memberPage('FriendsPage')
const NotificationsPage = memberPage('NotificationsPage')
const UserSearchPage = memberPage('UserSearchPage')
const PostDetailPage = memberPage('PostDetailPage')
const LatencyPage = lazy(() => import('../features/latency/pages/LatencyPage'))
const DevUiMockPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('../dev/ui-mocks/DevUiMockPage')).DevUiMockPage }))
  : null

function RouteEffects() {
  const { pathname, hash } = useLocation()
  const previousPath = useRef(pathname)
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = previous }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
      else {
        // Home restores the active feed's position before the first paint.
        if (pathname !== '/home' && pathname !== '/home/') window.scrollTo({ top: 0, behavior: 'instant' })
        if (previousPath.current !== pathname) {
          const heading = document.querySelector('h1')
          heading?.setAttribute('tabindex', '-1')
          heading?.focus({ preventScroll: true })
        }
      }
      previousPath.current = pathname
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash])
  return null
}

export function AppRouter() {
  const { pathname, hash } = useLocation()
  const { t } = useTranslation('common')
  if (pathname === '/tools/latency') {
    return <Suspense fallback={<div role="status">{t('loadingPage')}</div>}>
      <LatencyPage key={hash} fragment={hash.slice(1)} />
    </Suspense>
  }
  if (import.meta.env.DEV && DevUiMockPage && pathname.startsWith('/dev/ui')) {
    return (
      <Suspense fallback={<div className="auth-session-checking" role="status">{t('loadingPage')}</div>}>
        <Routes>
          <Route path="/dev/ui" element={<DevUiMockPage />} />
          <Route path="/dev/ui/:section" element={<DevUiMockPage />} />
        </Routes>
      </Suspense>
    )
  }
  return <ProductionRouter />
}

function ProductionRouter() {
  useRestoreSession()
  const { t } = useTranslation('common')
  return (
    <Suspense fallback={<div className="auth-session-checking" role="status">{t('loadingPage')}</div>}>
      <RouteEffects />
      <Routes>
          <Route path="/" element={<App />} />
          <Route element={<AppShell />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/profile/:userId" element={<PublicProfilePage />} />
            <Route path="/posts/:postId" element={<PostDetailPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/search" element={<UserSearchPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/friends" element={<FriendsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>
          </Route>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/verify-email" element={<VerifyEmailPage />} />
          </Route>
          <Route path="/check-email" element={<CheckEmailPage />} />
          <Route path="/verify-email/confirm" element={<ConfirmEmailPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/preview" element={<PreviewPage />} />
          <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
