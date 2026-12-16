import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useFriendsList } from '../../friends'
import type { FriendSummary } from '../../friends'
import { isProfileId, usePublicProfile } from '../../social/hooks/usePublicProfile'
import { ChatContactList } from '../components/ChatContactList'
import { ChatWindow } from '../components/ChatWindow'
import '../quick-chat.css'
import '../chat-page.css'

const MOBILE = window.matchMedia('(max-width: 760px)')
function subscribeMobile(callback: () => void) {
  MOBILE.addEventListener('change', callback)
  return () => MOBILE.removeEventListener('change', callback)
}

export function ChatPage() {
  const { t } = useTranslation('home')
  const { user: me } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const { state, retry, loadMore, more } = useFriendsList('friends')
  const isMobile = useSyncExternalStore(subscribeMobile, () => MOBILE.matches)
  const [query, setQuery] = useState('')
  const [shouldFocusComposer, setShouldFocusComposer] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const restoreFocusToList = useRef(false)

  usePageTitle(t('chat.pageTitle'))

  const rawUserId = searchParams.get('user')?.trim().toLowerCase() || undefined
  const friends = state.status === 'ready' ? state.page.items.map(item => item.user) : []
  const isEmpty = state.status === 'ready' && !friends.length
  const hasMore = state.status === 'ready' && Boolean(state.page.nextCursor)
  const contact = me?.id === rawUserId ? me : friends.find(person => person.id === rawUserId)
  // A direct link can point beyond the first page of friends.
  const lookupId = hasMore && !contact && rawUserId && isProfileId(rawUserId) ? rawUserId : undefined
  const lookup = usePublicProfile(lookupId)
  const extraFriend = lookup.state.status === 'loaded' && lookup.state.profile.relationship.status === 'friends'
    ? lookup.state.profile : undefined
  const people = isEmpty && me ? [me] : extraFriend ? [extraFriend, ...friends] : friends
  const selectedUser = contact ?? extraFriend
  const detailStatus = lookupId ? lookup.state.status : state.status

  const showSidebar = !isMobile || !rawUserId
  const showDetail = !isMobile || Boolean(rawUserId)

  useEffect(() => {
    if (showSidebar && restoreFocusToList.current) {
      restoreFocusToList.current = false
      const target =
        searchRef.current ??
        sidebarRef.current?.querySelector<HTMLButtonElement>('.chat-contact')
      target?.focus({ preventScroll: true })
    }
  }, [showSidebar])

  function handleSelectContact(user: FriendSummary) {
    setShouldFocusComposer(true)
    setSearchParams({ user: user.id }, { replace: Boolean(rawUserId) })
  }

  function handleBackToList() {
    restoreFocusToList.current = true
    setShouldFocusComposer(false)
    setSearchParams({}, { replace: true })
  }

  const mobileBackHeader = isMobile ? (
    <div className="chat-page-mobile-bar">
      <button
        type="button"
        className="feed-icon-button"
        aria-label={t('back')}
        onClick={handleBackToList}
      >
        <FeedIcon name="back" />
      </button>
      <span>{t('chat.title')}</span>
    </div>
  ) : null

  return (
    <section className="chat-page" aria-labelledby="chat-page-heading">
      <header className="chat-page-header">
        <div className="chat-page-title-row">
          <h1 id="chat-page-heading">
            <FeedIcon name="chat" />
            {t('chat.title')}
          </h1>
        </div>
        <p className="chat-page-notice" role="note">
          {t('chat.pageNotice')}
        </p>
      </header>

      <div className="chat-page-shell feed-card">
        {showSidebar && (
          <aside
            ref={sidebarRef}
            className="chat-page-sidebar"
            aria-label={t('chat.contactsLabel')}
          >
            <ChatContactList
              people={people}
              status={state.status}
              isEmpty={isEmpty}
              hasMore={hasMore}
              moreStatus={more}
              query={query}
              onQueryChange={setQuery}
              selectedId={selectedUser?.id}
              searchRef={searchRef}
              showManageFriendsLink
              onSelect={handleSelectContact}
              onRetry={retry}
              onLoadMore={() => void loadMore()}
            />
          </aside>
        )}

        {showDetail && (
          <div className="chat-page-main">
            {selectedUser ? (
              <ChatWindow
                key={selectedUser.id}
                variant="page"
                user={selectedUser}
                onBack={isMobile ? handleBackToList : undefined}
                autoFocus={shouldFocusComposer}
              />
            ) : rawUserId && detailStatus === 'loading' ? (
              <div className="chat-page-state-wrap">
                {mobileBackHeader}
                <div className="chat-page-state" role="status">
                  <p>{t('friendFeed.peopleLoading')}</p>
                </div>
              </div>
            ) : rawUserId && detailStatus === 'error' ? (
              <div className="chat-page-state-wrap">
                {mobileBackHeader}
                <div className="chat-page-state" role="alert">
                  <p>{t('friendFeed.peopleError')}</p>
                  <button type="button" className="feed-primary" onClick={lookupId ? lookup.retry : retry}>
                    {t('friendFeed.retry')}
                  </button>
                </div>
              </div>
            ) : rawUserId ? (
              <div className="chat-page-state-wrap">
                {mobileBackHeader}
                <div className="chat-page-state">
                  <span className="chat-page-state-icon">
                    <FeedIcon name="chat" />
                  </span>
                  <p>{t('chat.notFound')}</p>
                  <Link className="feed-primary" to="/friends">
                    {t('manageFriends')}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="chat-page-state">
                <span className="chat-page-state-icon">
                  <FeedIcon name="chat" />
                </span>
                <h2>{t('chat.selectTitle')}</h2>
                <p>{isEmpty && me ? t('chat.selfHint') : t('chat.selectHint')}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
