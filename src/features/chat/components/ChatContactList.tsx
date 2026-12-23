import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import { usePrivateDraft } from '../../../hooks/usePrivateDraft'
import { searchText } from '../chat-format'
import { ChatSearch } from './ChatSearch'

function ContactSubtitle({ user }: { user: FriendSummary }) {
  const { t } = useTranslation('home')
  const [draft] = usePrivateDraft(`chat:${user.id}`, '')
  return <small>{draft.trim() ? `${t('chat.draft')}: ${draft}` : `@${user.username}`}</small>
}

type ChatContactListProps = {
  people: FriendSummary[]
  status: 'loading' | 'error' | 'ready'
  isEmpty: boolean
  hasMore: boolean
  moreStatus: 'idle' | 'loading' | 'error'
  query: string
  onQueryChange: (value: string) => void
  selectedId?: string
  isSelectionActive?: boolean
  onSelect: (user: FriendSummary, button: HTMLButtonElement) => void
  onRetry: () => void
  onLoadMore: () => void
  searchRef?: RefObject<HTMLInputElement | null>
  showManageFriendsLink?: boolean
}

export function ChatContactList({
  people,
  status,
  isEmpty,
  hasMore,
  moreStatus,
  query,
  onQueryChange,
  selectedId,
  isSelectionActive = true,
  onSelect,
  onRetry,
  onLoadMore,
  searchRef,
  showManageFriendsLink = false,
}: ChatContactListProps) {
  const { t } = useTranslation('home')
  const canSearch = !isEmpty && people.length > 0
  const normalized = searchText(query)
  const visible = canSearch && normalized
    ? people.filter(user => searchText(`${user.fullName} @${user.username}`).includes(normalized))
    : people

  return (
    <>
      {canSearch && <ChatSearch label={t('chat.search')} value={query} onChange={onQueryChange} searchRef={searchRef} />}
      <div className="chat-list">
        {status === 'loading' && <p role="status">{t('friendFeed.peopleLoading')}</p>}
        {status === 'error' && (
          <p role="alert">
            {t('friendFeed.peopleError')}{' '}
            <button type="button" onClick={onRetry}>
              {t('friendFeed.retry')}
            </button>
          </p>
        )}
        {isEmpty && <p>{t('chat.empty')}</p>}
        {canSearch && !visible.length && <p role="status">{t('chat.noMatch')}</p>}
        {visible.map(user => {
          const isSelected = selectedId === user.id && isSelectionActive
          return (
            <button
              className="chat-contact"
              type="button"
              key={user.id}
              aria-label={t('chat.open', { name: user.fullName })}
              aria-pressed={isSelected}
              onClick={event => onSelect(user, event.currentTarget)}
            >
              <MemberAvatar user={user} />
              <span>
                <strong>{user.fullName}</strong>
                <ContactSubtitle user={user} />
              </span>
              <FeedIcon name="comment" />
            </button>
          )
        })}
        {isEmpty && showManageFriendsLink && (
          <Link className="chat-manage-link" to="/friends">
            {t('manageFriends')} <FeedIcon name="arrow" />
          </Link>
        )}
        {status === 'ready' && hasMore && (
          <button
            type="button"
            className="chat-load-more"
            disabled={moreStatus === 'loading'}
            onClick={onLoadMore}
          >
            {t(
              moreStatus === 'error'
                ? 'friendFeed.retry'
                : moreStatus === 'loading'
                  ? 'friendFeed.peopleLoading'
                  : 'friendFeed.more',
            )}
          </button>
        )}
      </div>
    </>
  )
}
