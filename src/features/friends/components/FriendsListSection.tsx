import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendsListKind } from '../api/friends-list.api'
import { useFriendsList } from '../hooks/useFriendsList'
import './friends-list.css'

const titles = {
  friends: 'friends.yourFriends',
  incoming: 'friends.requests',
  outgoing: 'friends.sent',
} as const

const emptyCopy = {
  incoming: { title: 'friends.emptyIncomingTitle', hint: 'friends.emptyIncomingHint', icon: 'friends' as const, showSearch: false },
  outgoing: { title: 'friends.emptyOutgoingTitle', hint: 'friends.emptyOutgoingHint', icon: 'send' as const, showSearch: true },
  friends: { title: 'friends.emptyFriendsTitle', hint: 'friends.emptyFriendsHint', icon: 'friends' as const, showSearch: true },
} as const

export function FriendsListSection({ kind, onAccepted }: { kind: FriendsListKind; onAccepted?: () => void }) {
  const { t } = useTranslation(['social', 'people', 'home'])
  const headingId = useId()
  const { state, more, loadMore, retry, updateRequest, submittingId, hasMutationError } = useFriendsList(kind, onAccepted)
  const empty = emptyCopy[kind]

  return <section className="people-section-card" aria-labelledby={headingId}>
    <div className="people-section-head">
      <h2 id={headingId}>
        {t(titles[kind], { ns: 'social' })}
        {state.status === 'ready' && state.page.items.length > 0 && (
          <span className="people-count-badge" aria-label={t('friends.loadedCount', { ns: 'people', count: state.page.items.length })}>
            {state.page.items.length}
          </span>
        )}
      </h2>
    </div>

    {state.status === 'loading' && <div className="people-loading" role="status">
      <p className="people-loading-text">{t('friendsList.loading', { ns: 'social' })}</p>
      <div className="people-skeleton-row" aria-hidden="true">
        <span className="people-skeleton-avatar" />
        <div className="people-skeleton-lines">
          <span className="people-skeleton-line" />
          <span className="people-skeleton-line people-skeleton-line--short" />
        </div>
      </div>
      <div className="people-skeleton-row" aria-hidden="true">
        <span className="people-skeleton-avatar" />
        <div className="people-skeleton-lines">
          <span className="people-skeleton-line" />
          <span className="people-skeleton-line people-skeleton-line--short" />
        </div>
      </div>
    </div>}

    {state.status === 'error' && <div className="people-state-box people-state-box--error">
      <p className="people-state-title" role="alert">{t('friendsList.error', { ns: 'social' })}</p>
      <button type="button" className="feed-primary" onClick={retry}>
        {t('personalProfile.retry', { ns: 'social' })}
      </button>
    </div>}

    {state.status === 'ready' && <>
      {state.page.items.length === 0 && <div className="people-state-box" role="status">
        <span className="people-state-icon" aria-hidden="true"><FeedIcon name={empty.icon} /></span>
        <p className="people-state-title">{t(empty.title, { ns: 'people' })}</p>
        <p className="people-state-hint">{t(empty.hint, { ns: 'people' })}</p>
        {empty.showSearch && <Link to="/search" className="people-state-cta">
          <FeedIcon name="search" />
          <span>{t('friends.findPeople', { ns: 'people' })}</span>
        </Link>}
      </div>}

      {state.page.items.length > 0 && <ul className="friends-list">
        {state.page.items.map(({ id, user }) => <li key={id} className="people-list-row">
          <Link to={`/profile/${encodeURIComponent(user.id)}`} className="friends-list-person">
            <MemberAvatar user={user} />
            <div className="people-identity-text">
              <strong>{user.fullName}</strong>
              <small>@{user.username}</small>
            </div>
          </Link>
          <div className="people-row-actions">
            {kind === 'friends' && <Link
              to={`/chat?with=${encodeURIComponent(user.id)}`}
              className="people-message-link"
              aria-label={t('chat.open', { ns: 'home', name: user.fullName })}
            >
              <FeedIcon name="chat" />
              <span>{t('friends.message', { ns: 'people' })}</span>
            </Link>}
            {kind === 'incoming' && <button
              type="button"
              className="feed-primary"
              disabled={!!submittingId}
              aria-busy={submittingId === id}
              onClick={() => void updateRequest(id)}
            >
              {submittingId === id ? t('friendRequests.saving', { ns: 'social' }) : t('friends.accept', { ns: 'social' })}
            </button>}
            <button
              type="button"
              className="friends-list-cancel"
              disabled={!!submittingId}
              aria-busy={submittingId === id}
              onClick={() => {
                if (kind !== 'friends' || window.confirm(t('friends.confirmUnfriendNamed', { name: user.fullName }))) {
                  void updateRequest(id, kind === 'incoming' ? 'reject' : undefined)
                }
              }}
            >
              {submittingId === id ? t('friendRequests.saving') : t(kind === 'friends' ? 'friends.unfriend' : kind === 'incoming' ? 'friends.reject' : 'friends.cancel')}
            </button>
          </div>
        </li>)}
      </ul>}

      {hasMutationError && <p className="people-inline-error" role="alert">{t('friendRequests.error', { ns: 'social' })}</p>}

      {state.page.nextCursor && <div className="people-pagination">
        {more === 'error' && <p className="people-inline-error" role="alert">{t('friends.moreError', { ns: 'people' })}</p>}
        <button
          type="button"
          className={more === 'error' ? 'feed-primary' : 'people-secondary-btn'}
          disabled={more === 'loading'}
          aria-busy={more === 'loading'}
          onClick={() => void loadMore()}
        >
          {t(more === 'loading' ? 'friendsList.loading' : more === 'error' ? 'personalProfile.retry' : 'friendsList.more', { ns: 'social' })}
        </button>
      </div>}

      {!state.page.nextCursor && state.page.items.length > 0 && kind === 'friends' && (
        <p className="people-end-note">{t('friends.endOfList', { ns: 'people' })}</p>
      )}
    </>}
  </section>
}
