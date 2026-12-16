import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { QuickChat } from '../../features/chat'
import { FeedIcon } from '../../features/feed/components/FeedIcon'
import { useFriendsList } from '../../features/friends'
import { MemberAvatar } from '../common/MemberAvatar'

function IncomingRequests() {
  const { t } = useTranslation('home')
  const { state, retry } = useFriendsList('incoming')
  if (state.status === 'loading') return <p role="status">{t('friendFeed.peopleLoading')}</p>
  if (state.status === 'error') return <p role="alert">
    {t('friendFeed.peopleError')}{' '}
    <button type="button" className="feed-primary" onClick={retry}>{t('friendFeed.retry')}</button>
  </p>
  if (state.status !== 'ready' || !state.page.items.length) {
    return <p className="feed-muted">{t('friendFeed.noRequests')}</p>
  }
  return state.page.items.slice(0, 2).map(({ id, user }) => (
    <Link className="feed-person feed-suggestion" key={id} to={`/profile/${encodeURIComponent(user.id)}`}>
      <MemberAvatar user={user} />
      <strong>{user.fullName}</strong>
    </Link>
  ))
}

export function AppRightRail({ inbox }: { inbox: RefObject<HTMLDialogElement | null> }) {
  const { t } = useTranslation('home')
  return <aside className="feed-right">
    <QuickChat inbox={inbox} />
    <section className="feed-card feed-people-card">
      <h2><FeedIcon name="friends" />{t('requests')}</h2>
      <IncomingRequests />
      <Link className="feed-side-link" to="/friends">{t('manageFriends')} <FeedIcon name="arrow" /></Link>
    </section>
  </aside>
}
