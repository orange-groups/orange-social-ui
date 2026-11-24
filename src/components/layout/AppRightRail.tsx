import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useFriendsList } from '../../features/friends'

function PeoplePreview({ kind, limit }: { kind: 'incoming' | 'friends'; limit: number }) {
  const { t } = useTranslation('home')
  const { state, retry } = useFriendsList(kind)
  if (state.status === 'loading') return <p role="status">{t('friendFeed.peopleLoading')}</p>
  if (state.status === 'error') return <p role="alert">
    {t('friendFeed.peopleError')}{' '}
    <button type="button" className="feed-primary" onClick={retry}>{t('friendFeed.retry')}</button>
  </p>
  if (state.status !== 'ready' || !state.page.items.length) {
    return <p className="feed-muted">{t(kind === 'incoming' ? 'friendFeed.noRequests' : 'friendFeed.noFriends')}</p>
  }
  return state.page.items.slice(0, limit).map(({ id, user }) => (
    <Link className="feed-person feed-suggestion" key={id} to={`/profile/${encodeURIComponent(user.id)}`}>
      {user.avatarUrl ? <img className="feed-avatar" src={user.avatarUrl} alt="" />
        : <span className="feed-avatar feed-self" aria-hidden="true">{user.fullName.charAt(0).toUpperCase()}</span>}
      <strong>{user.fullName}</strong>
    </Link>
  ))
}

export function AppRightRail() {
  const { t } = useTranslation('home')
  return <aside className="feed-right">
    <section className="feed-card feed-people-card"><h2>{t('requests')}</h2><PeoplePreview kind="incoming" limit={2} /><Link className="feed-side-link" to="/friends">{t('manageFriends')}</Link></section>
    <section className="feed-contacts"><h2>{t('friends')}</h2><PeoplePreview kind="friends" limit={4} /></section>
  </aside>
}
