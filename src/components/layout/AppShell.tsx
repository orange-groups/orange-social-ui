import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AppearanceControls } from '../preferences/AppearanceControls'
import { Brand } from '../common/Brand'
import { MemberAvatar } from '../common/MemberAvatar'
import { AppSidebar } from './AppSidebar'
import { AppRightRail } from './AppRightRail'
import { useLogout, useSession } from '../../features/auth'
import { UserSearchBar } from '../../features/users'
import { NotificationsBell, NotificationsProvider } from '../../features/notifications'
import { RelationshipFeedback } from '../../features/friends'
import { ChatRealtimeProvider } from '../../features/chat'
import { FeedIcon } from '../../features/feed/components/FeedIcon'
import { HomeFeedProvider } from '../../features/feed/HomeFeedProvider'
import '../../features/feed/feed.css'
import '../../styles/feature-controls.css'
import './app-shell.css'

function AccountMenu() {
  const { t } = useTranslation('home')
  const { user } = useSession()
  const { isLoggingOut, handleLogout } = useLogout()
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  if (!user) return null
  return <>
    <button type="button" className="account-toggle" popoverTarget={id}
      aria-label={t('accountMenu')}>
      <MemberAvatar user={user} />
    </button>
    <div ref={menu} className="feed-popover account-menu" popover="auto" id={id}>
      <Link to="/profile" onClick={() => menu.current?.hidePopover()}><FeedIcon name="profile" />{t('profile')}</Link>
      <Link to="/settings" onClick={() => menu.current?.hidePopover()}><FeedIcon name="settings" />{t('settings')}</Link>
      <AppearanceControls />
      <button type="button" className="feed-logout" onClick={() => void handleLogout()} disabled={isLoggingOut}>
        <FeedIcon name="logout" />{t('logout')}
      </button>
    </div>
  </>
}

function MobileSearch({ query }: { query: string }) {
  const { t } = useTranslation('home')
  const id = useId()
  return <>
    <button type="button" className="feed-icon-button mobile-search-toggle" popoverTarget={id}
      aria-label={t('peopleSearch.submit')}><FeedIcon name="search" /></button>
    <div className="feed-popover mobile-search" popover="auto" id={id}
      onToggle={event => {
        if (event.newState === 'open') event.currentTarget.querySelector('input')?.focus()
      }}>
      <UserSearchBar initialQuery={query} />
    </div>
  </>
}

export function AppShell() {
  const { user } = useSession()
  if (!user) return <GuestLayout />
  return <NotificationsProvider key={user.id}>
    <div className="orange-feed">
      <ChatRealtimeProvider>
        <MemberLayout />
      </ChatRealtimeProvider>
    </div>
  </NotificationsProvider>
}

function GuestLayout() {
  const { t } = useTranslation('landing')
  const { pathname, search, hash } = useLocation()
  return <div className="orange-feed guest-layout">
    <header className="feed-header"><div className="feed-header-inner">
      <Brand className="feed-brand" to="/home" />
      <div className="feed-header-right">
        <AppearanceControls />
        <Link className="feed-primary" to="/login" state={{ from: pathname + search + hash }}>{t('login')}</Link>
      </div>
    </div></header>
    <main className="feed-layout feed-main"><HomeFeedProvider><Outlet /></HomeFeedProvider></main>
  </div>
}

function MemberLayout() {
  const { t } = useTranslation('home')
  const location = useLocation()
  const hasRightRail = location.pathname === '/home'
  const inbox = useRef<HTMLDialogElement>(null)
  const query = location.pathname === '/search' ? new URLSearchParams(location.search).get('q') ?? '' : ''
  return <>
    <header className="feed-header"><div className="feed-header-inner">
      <Brand className="feed-brand" to="/home" />
      <UserSearchBar key={query} initialQuery={query} />
      <div className="feed-header-right">
        {location.pathname !== '/search' && <MobileSearch key={location.key} query={query} />}
        <AppearanceControls />
        {hasRightRail
          ? <button className="feed-icon-button chat-launcher" type="button" aria-haspopup="dialog"
              aria-label={t('chat.title')} onClick={() => inbox.current?.showModal()}><FeedIcon name="chat" /></button>
          : <NavLink to="/chat" className="feed-icon-button mobile-chat-link" aria-label={t('chat.title')}>
              <FeedIcon name="chat" />
            </NavLink>}
        <NotificationsBell />
        <AccountMenu />
      </div>
    </div></header>
    <div className={`feed-layout${hasRightRail ? '' : ' feed-layout--two-column'}`}>
      <AppSidebar />
      <main className="feed-main"><RelationshipFeedback /><HomeFeedProvider><Outlet /></HomeFeedProvider></main>
      {hasRightRail && <AppRightRail inbox={inbox} />}
    </div>
  </>
}
