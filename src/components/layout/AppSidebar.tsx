import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'
import { FeedIcon } from '../../features/feed/components/FeedIcon'
import { useSession } from '../../features/auth'
import { MemberAvatar } from '../common/MemberAvatar'

const links = [
  { to: '/home', key: 'feed', icon: 'home' },
  { to: '/friends', key: 'friends', icon: 'friends' },
  { to: '/chat', key: 'chat.title', icon: 'chat' },
  { to: '/saved', key: 'saved', icon: 'save' },
  { to: '/notifications', key: 'notifications', icon: 'bell' },
  { to: '/profile', key: 'profile', icon: 'profile' },
  { to: '/settings', key: 'settings', icon: 'settings' },
] as const

export function AppSidebar() {
  const { t } = useTranslation('home')
  const { user } = useSession()
  if (!user) return null
  return <aside className="feed-left app-sidebar">
    <Link className="feed-profile" to="/profile">
      <MemberAvatar user={user} />
      <div><strong>{user.fullName}</strong><small>@{user.username}</small></div>
    </Link>
    <nav className="feed-nav" aria-label={t('navigation')}>
      {links.map(link => <NavLink key={link.to} to={link.to} title={t(link.key)} className={({ isActive }) => isActive ? 'active' : undefined}>
        <FeedIcon name={link.icon} /><span>{t(link.key)}</span>
      </NavLink>)}
    </nav>
    <small className="feed-side-bottom">© 2026 Orange Social</small>
  </aside>
}
