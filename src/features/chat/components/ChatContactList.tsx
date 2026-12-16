import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import { useChatStore } from '../chat-context'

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
  const { threads } = useChatStore()
  const canSearch = !isEmpty && people.length > 0
  const normalized = query.trim().toLocaleLowerCase()
  const visible = canSearch && normalized
    ? people.filter(user => `${user.fullName} @${user.username}`.toLocaleLowerCase().includes(normalized))
    : people

  return (
    <>
      {canSearch && (
        <div className="chat-search">
          <FeedIcon name="search" />
          <input
            ref={searchRef}
            type="search"
            placeholder={t('chat.search')}
            aria-label={t('chat.search')}
            value={query}
            onChange={event => onQueryChange(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="chat-search-clear"
              aria-label={t('clearSearch')}
              onClick={() => {
                onQueryChange('')
                searchRef?.current?.focus()
              }}
            >
              <FeedIcon name="close" />
            </button>
          )}
        </div>
      )}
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
          const thread = threads[user.id]
          const last = thread?.messages.at(-1)
          const label = isEmpty ? t('chat.try') : user.fullName
          const isSelected = selectedId === user.id && isSelectionActive
          return (
            <button
              className="chat-contact"
              type="button"
              key={user.id}
              aria-label={isEmpty ? label : t('chat.open', { name: label })}
              aria-pressed={isSelected}
              onClick={event => onSelect(user, event.currentTarget)}
            >
              <MemberAvatar user={user} />
              <span>
                <strong>{label}</strong>
                <small>
                  {thread?.draft.trim()
                    ? `${t('chat.draft')}: ${thread.draft}`
                    : last
                      ? `${t('you')}: ${last.text}`
                      : `@${user.username}`}
                </small>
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
