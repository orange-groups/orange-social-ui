import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { chatDates, continuesGroup, startsTimeBlock } from '../chat-format'
import { useChatViewport } from '../hooks/useChatViewport'
import type { useChatThread } from '../useChatThread'

export function ChatMessages({ thread }: { thread: ReturnType<typeof useChatThread> }) {
  const { user } = useSession()
  const { t, i18n } = useTranslation('social')
  const { viewport, onScroll, away, jumpToLatest, older } = useChatViewport(thread, user?.id)
  const { items, conversation } = thread
  const peer = conversation?.peer
  const peerRead = items.find(item => item.id === conversation?.peerLastReadMessageId)?.sequence
  const dates = chatDates(i18n.language)
  const latest = thread.newCount ? t('chat.newMessages', { count: thread.newCount }) : t('chat.latest')
  return <div className="chat-message-area">
    <div className="chat-history" ref={viewport} tabIndex={0} onScroll={onScroll} role="region" aria-label={t('chat.messages')}>
      {thread.cursor && <button className="chat-more" type="button" disabled={thread.more === 'loading'} onClick={() => void older()}>
        {t(thread.more === 'loading' ? 'chat.loading' : 'chat.older')}
      </button>}
      {thread.more === 'error' && <p className="chat-notice" role="alert">{t('chat.loadError')}</p>}
      {!items.length && thread.status !== 'error' && <div className="chat-greeting" role="status">
        {thread.status === 'loading' ? t('chat.loading') : <><FeedIcon name="comment" />{t(thread.canCompose ? 'chat.sayHello' : 'chat.noMessages')}</>}
      </div>}
      {!thread.cursor && !!items.length && peer && <Link className="chat-intro" to={`/profile/${encodeURIComponent(peer.id)}`} title={t('chat.viewProfile')}>
        <MemberAvatar user={peer} />
        <strong>{peer.fullName}</strong>
      </Link>}
      <ol aria-live="polite" aria-relevant="additions">
        {items.map((message, index) => {
          const own = message.senderId === user?.id
          const grouped = index > 0 && continuesGroup(items[index - 1], message)
          const last = !continuesGroup(message, items[index + 1])
          const delivery = 'delivery' in message ? message.delivery : undefined
          const failed = delivery !== undefined && delivery !== 'sending'
          const read = peerRead !== undefined && message.sequence !== undefined && message.sequence <= peerRead
          const showReceipt = own && (failed || index === items.length - 1)
          return <Fragment key={message.id}>
            {startsTimeBlock(items[index - 1], message) && <li className="chat-day"><time dateTime={message.createdAt}>
              {dates.day(message.createdAt, t('chat.today'), t('chat.yesterday'))} · {dates.time(message.createdAt)}
            </time></li>}
            <li data-message={message.id} data-delivery={failed ? 'failed' : delivery}
              className={own ? 'chat-own' : 'chat-received'} data-grouped={grouped} data-last={last}>
              {!own && last && peer && <MemberAvatar user={peer} />}
              <p dir="auto" data-like={message.content === '👍'} title={new Date(message.createdAt).toLocaleString(i18n.language)}>
                <span className="sr-only">{own ? t('chat.you') : peer?.fullName ?? t('chat.unavailable')}: </span>
                {message.content}
              </p>
              <small className={showReceipt ? 'chat-meta' : 'sr-only'}>
                <time dateTime={message.createdAt}>{dates.time(message.createdAt)}</time>
                {failed ? <>
                  <span role="alert">{t('chat.sendError')}</span>
                  {thread.canSend && <button type="button" onClick={() => void thread.send(message.content, message.id)}>
                    {t('chat.retrySend')}
                  </button>}
                  <button type="button" onClick={() => thread.dismiss(message.id)}>{t('chat.discard')}</button>
                </> : delivery === 'sending' ? <span role="status">{t('chat.sending')}</span> : own && <span data-read={read}>
                  {showReceipt && (read && peer ? <MemberAvatar user={peer} /> : <FeedIcon name="check" />)}
                  {t(read ? 'chat.read' : 'chat.sent')}
                </span>}
              </small>
              {!delivery && <span className="chat-message-end" aria-hidden="true" />}
            </li>
          </Fragment>
        })}
      </ol>
    </div>
    {away && <button type="button" className="chat-jump" aria-label={latest} title={latest} onClick={jumpToLatest}>
      <FeedIcon name="arrow" />{thread.newCount > 0 && <span role="status">{latest}</span>}
    </button>}
  </div>
}
