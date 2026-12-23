import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { BlockedListSection, FollowingListSection, FriendsListSection, type FriendSummary } from '../../friends'
import { BlockDialog } from '../components/BlockDialog'

type FriendsView = 'all' | 'requests' | 'friends' | 'following' | 'blocked'

export function FriendsPage() {
  const { t } = useTranslation(['social', 'people'])
  const [friendsRevision, setFriendsRevision] = useState(0)
  const [target, setTarget] = useState<FriendSummary>()
  const [params, setParams] = useSearchParams()
  const filter = params.get('view')
  const view = filter === 'friends' || filter === 'requests' || filter === 'following' || filter === 'blocked' ? filter : 'all'
  const setView = (next: FriendsView) => setParams(next === 'all' ? {} : { view: next }, { replace: true })
  usePageTitle(t('friends.title', { ns: 'social' }))

  const showRequests = view === 'all' || view === 'requests'
  const showFriends = view === 'all' || view === 'friends'

  return <div className="people-page">
    <header className="people-page-header">
      <h1>{t('friends.title', { ns: 'social' })}</h1>
      <p>{t('friends.description', { ns: 'social' })}</p>
      <div className="people-filter-bar" role="group" aria-label={t('friends.tabsLabel', { ns: 'people' })}>
        <button type="button" className="people-filter-btn" aria-pressed={view === 'all'} onClick={() => setView('all')}>
          {t('friends.all', { ns: 'people' })}
        </button>
        <button type="button" className="people-filter-btn" aria-pressed={view === 'requests'} onClick={() => setView('requests')}>
          {t('friends.requestsGroup', { ns: 'people' })}
        </button>
        <button type="button" className="people-filter-btn" aria-pressed={view === 'friends'} onClick={() => setView('friends')}>
          {t('friends.friendsGroup', { ns: 'people' })}
        </button>
        <button type="button" className="people-filter-btn" aria-pressed={view === 'following'} onClick={() => setView('following')}>
          {t('recommended.following')}
        </button>
        <button type="button" className="people-filter-btn" aria-pressed={view === 'blocked'} onClick={() => setView('blocked')}>
          {t('blocks.tab', { ns: 'people' })}
        </button>
      </div>
    </header>

    {showRequests && <div className="people-requests-stack">
      <FriendsListSection kind="incoming" onAccepted={() => setFriendsRevision(current => current + 1)} />
      <FriendsListSection kind="outgoing" />
    </div>}

    {showFriends && <FriendsListSection kind="friends" key={friendsRevision} />}
    {view === 'following' && <FollowingListSection />}
    {view === 'blocked' && <BlockedListSection onUnblock={setTarget} />}
    {view === 'blocked' && target && <BlockDialog person={target} action="unblock"
      onClose={() => setTarget(undefined)} onSuccess={() => setTarget(undefined)} />}
  </div>
}
