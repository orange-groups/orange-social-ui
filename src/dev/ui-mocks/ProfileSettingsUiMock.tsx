import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'
import { MemberAvatar } from '../../components/common/MemberAvatar'
import { useSession } from '../../features/auth'
import { setSession } from '../../features/auth/session.store'
import { FeedIcon } from '../../features/feed/components/FeedIcon'
import { HomeFeedProvider } from '../../features/feed/HomeFeedProvider'
import { ProfilePage } from '../../features/social/pages/ProfilePage'
import { SettingsPage } from '../../features/social/pages/SettingsPage'
import { MOCK_USER, type PostMockStore } from './mock-fetch'
import '../../components/layout/app-shell.css'

type MockProps = { store: PostMockStore; onReset: () => void }

const mockLinks = [
  { to: '/dev/ui/posts', key: 'feed', icon: 'home', enabled: true },
  { to: '#friends', key: 'friends', icon: 'friends', enabled: false },
  { to: '#chat', key: 'chat.title', icon: 'chat', enabled: false },
  { to: '#saved', key: 'saved', icon: 'save', enabled: false },
  { to: '#notifications', key: 'notifications', icon: 'bell', enabled: false },
  { to: '/dev/ui/profile', key: 'profile', icon: 'profile', enabled: true },
  { to: '/dev/ui/settings', key: 'settings', icon: 'settings', enabled: true },
] as const

function MockMemberFrame({ activeKey, onReset, children }: {
  activeKey: 'profile' | 'settings'
  onReset: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('home')
  const { user } = useSession()
  const isVerified = Boolean(user?.isEmailVerified)

  function toggleVerified() {
    const base = user ?? MOCK_USER
    setSession({
      accessToken: 'dev-mock-token',
      user: { ...base, isEmailVerified: !isVerified },
    })
  }

  return <div className="feed-layout feed-layout--two-column dev-mock-layout">
    <aside className="feed-left app-sidebar">
      {user && <Link className="feed-profile" to="/dev/ui/profile">
        <MemberAvatar user={user} />
        <div><strong>{user.fullName}</strong><small>@{user.username}</small></div>
      </Link>}
      <nav className="feed-nav" aria-label={t('navigation')}>
        {mockLinks.map(link => link.enabled
          ? <NavLink
            key={link.key}
            to={link.to}
            title={t(link.key)}
            className={link.key === activeKey ? 'active' : undefined}
          >
            <FeedIcon name={link.icon} /><span>{t(link.key)}</span>
          </NavLink>
          : <span
            key={link.key}
            className="dev-mock-nav-disabled"
            data-icon={link.icon}
            title={`${t(link.key)} (mock disabled)`}
            aria-disabled="true"
          >
            <FeedIcon name={link.icon} /><span>{t(link.key)}</span>
          </span>)}
      </nav>
      <small className="feed-side-bottom">© 2026 Orange Social</small>
    </aside>

    <main className="feed-main">
      <div className="dev-mock-inline-bar">
        <button type="button" className="dev-mock-btn" onClick={toggleVerified}>
          Email: {isVerified ? 'Đã xác minh ✓' : 'Chưa xác minh'}
        </button>
        <button type="button" className="dev-mock-btn" onClick={onReset}>
          Reset dữ liệu mock
        </button>
      </div>
      {children}
    </main>
  </div>
}

export function ProfileUiMock({ onReset }: MockProps) {
  return <MockMemberFrame activeKey="profile" onReset={onReset}>
    <HomeFeedProvider>
      <ProfilePage />
    </HomeFeedProvider>
  </MockMemberFrame>
}

export function SettingsUiMock({ onReset }: MockProps) {
  return <MockMemberFrame activeKey="settings" onReset={onReset}>
    <SettingsPage />
  </MockMemberFrame>
}
