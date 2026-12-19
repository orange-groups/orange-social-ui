import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FriendsListSection } from '../../friends'

type FriendsView = 'all' | 'requests' | 'friends'

export function FriendsPage() {
  const { t } = useTranslation(['social', 'people'])
  const [friendsRevision, setFriendsRevision] = useState(0)
  const [view, setView] = useState<FriendsView>('all')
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
      </div>
    </header>

    {showRequests && <div className="people-requests-stack">
      <FriendsListSection kind="incoming" onAccepted={() => setFriendsRevision(current => current + 1)} />
      <FriendsListSection kind="outgoing" />
    </div>}

    {showFriends && <FriendsListSection kind="friends" key={friendsRevision} />}
  </div>
}
