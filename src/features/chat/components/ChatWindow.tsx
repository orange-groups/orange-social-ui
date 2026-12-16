import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import type { useQuickChat } from '../hooks/useQuickChat'

type ChatWindowProps = {
  user: FriendSummary
  chat: ReturnType<typeof useQuickChat>
  onClose: () => void
  onBack?: () => void
}

export function ChatWindow({ user, chat, onClose, onBack }: ChatWindowProps) {
  const { t, i18n } = useTranslation('home')
  const { user: me } = useSession()
  const input = useRef<HTMLTextAreaElement>(null)
  const history = useRef<HTMLDivElement>(null)
  const { draft, messages } = chat.thread
  const time = new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' })

  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight
  }, [messages.length])

  function send() {
    chat.send()
    input.current?.focus()
  }

  return <section className="chat-window" aria-label={t('chat.open', { name: user.fullName })}
    onKeyDown={event => { if (!onBack && event.key === 'Escape') onClose() }}>
    <header>
      {onBack && <button className="feed-icon-button" type="button" aria-label={t('back')} onClick={onBack}><FeedIcon name="back" /></button>}
      <Link to={me?.id === user.id ? '/profile' : `/profile/${encodeURIComponent(user.id)}`}>
        <MemberAvatar user={user} /><strong>{user.fullName}</strong>
      </Link>
      {!onBack && <button type="button" className="feed-icon-button" aria-label={t('chat.minimize')}
        onClick={() => chat.setMinimized(true)}><FeedIcon name="minimize" /></button>}
      <button className="feed-icon-button" type="button" aria-label={t('close')} onClick={onClose}><FeedIcon name="close" /></button>
    </header>
    <div className="chat-history" role="log" aria-label={t('chat.title')} ref={history}>
      {!messages.length && <div className="chat-intro">
        <MemberAvatar user={user} /><strong>{user.fullName}</strong><span>@{user.username}</span>
      </div>}
      {messages.map(message => <div className="chat-message" key={message.id}>
        <p>{message.text}</p>
        <time dateTime={new Date(message.createdAt).toISOString()}>{time.format(message.createdAt)}</time>
      </div>)}
    </div>
    <small className="chat-notice">{t('chat.preview')}</small>
    <form onSubmit={event => { event.preventDefault(); send() }}>
      <textarea ref={input} rows={1} maxLength={2000} value={draft} onChange={event => chat.setDraft(event.target.value)}
        aria-label={t('chat.placeholder')} placeholder={t('chat.placeholder')} onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            send()
          }
        }} />
      <button type="submit" className="feed-icon-button" disabled={!draft.trim()} aria-label={t('send')}><FeedIcon name="send" /></button>
    </form>
  </section>
}
