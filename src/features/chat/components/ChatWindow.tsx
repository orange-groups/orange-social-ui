import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import { useChatStore } from '../chat-context'
import { EMPTY_CONVERSATION } from '../types/chat.types'

type ChatWindowProps = {
  user: FriendSummary
  onClose?: () => void
  onMinimize?: () => void
  onBack?: () => void
  expandTo?: string
  onExpand?: () => void
  variant?: 'floating' | 'page'
  autoFocus?: boolean
}

function ExpandIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  )
}

export function ChatWindow({
  user,
  onClose,
  onMinimize,
  onBack,
  expandTo,
  onExpand,
  variant = 'floating',
  autoFocus = true,
}: ChatWindowProps) {
  const { t, i18n } = useTranslation('home')
  const { user: me } = useSession()
  const input = useRef<HTMLTextAreaElement>(null)
  const history = useRef<HTMLDivElement>(null)
  const { threads, setDraft, sendMessage } = useChatStore()
  const { draft, messages } = threads[user.id] ?? EMPTY_CONVERSATION
  const time = new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' })
  const profilePath = me?.id === user.id ? '/profile' : `/profile/${encodeURIComponent(user.id)}`

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true })
  }, [autoFocus])

  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages.length])

  function send() {
    sendMessage(user.id)
    input.current?.focus()
  }

  return (
    <section
      className={variant === 'page' ? 'chat-window chat-window--page' : 'chat-window'}
      aria-label={t('chat.open', { name: user.fullName })}
      onKeyDown={event => {
        if (onClose && !onBack && event.key === 'Escape') onClose()
      }}
    >
      <header>
        {onBack && (
          <button
            className="feed-icon-button"
            type="button"
            aria-label={t('back')}
            onClick={onBack}
          >
            <FeedIcon name="back" />
          </button>
        )}
        <Link className="chat-header-profile" to={profilePath}>
          <MemberAvatar user={user} />
          {variant === 'page' ? (
            <span className="chat-header-meta">
              <strong>{user.fullName}</strong>
              <small>@{user.username}</small>
            </span>
          ) : (
            <strong>{user.fullName}</strong>
          )}
        </Link>
        {expandTo && (
          <Link
            className="feed-icon-button chat-expand-link"
            to={expandTo}
            aria-label={t('chat.openFull')}
            title={t('chat.openFull')}
            onClick={onExpand}
          >
            <ExpandIcon />
          </Link>
        )}
        {onMinimize && (
          <button
            type="button"
            className="feed-icon-button"
            aria-label={t('chat.minimize')}
            onClick={onMinimize}
          >
            <FeedIcon name="minimize" />
          </button>
        )}
        {onClose && (
          <button
            className="feed-icon-button"
            type="button"
            aria-label={t('close')}
            onClick={onClose}
          >
            <FeedIcon name="close" />
          </button>
        )}
      </header>
      <div className="chat-history" role="log" aria-label={t('chat.title')} ref={history}>
        {!messages.length && (
          <div className="chat-intro">
            <MemberAvatar user={user} />
            <strong>{user.fullName}</strong>
            <span>@{user.username}</span>
          </div>
        )}
        {messages.map(message => (
          <div className="chat-message" key={message.id}>
            <p>{message.text}</p>
            <time dateTime={new Date(message.createdAt).toISOString()}>
              {time.format(message.createdAt)}
            </time>
          </div>
        ))}
      </div>
      {variant === 'floating' && <small className="chat-notice">{t('chat.preview')}</small>}
      <form
        onSubmit={event => {
          event.preventDefault()
          send()
        }}
      >
        <textarea
          ref={input}
          rows={1}
          maxLength={2000}
          value={draft}
          onChange={event => setDraft(user.id, event.target.value)}
          aria-label={t('chat.placeholder')}
          placeholder={t('chat.placeholder')}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <button
          type="submit"
          className="feed-icon-button"
          disabled={!draft.trim()}
          aria-label={t('send')}
        >
          <FeedIcon name="send" />
        </button>
      </form>
    </section>
  )
}
