import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { usePublicProfile } from '../../social/hooks/usePublicProfile'
import type { ChatUser, Conversation } from '../chat.api'
import { useChatThread } from '../useChatThread'
import { ChatComposer } from './ChatComposer'
import { ChatMessages } from './ChatMessages'
import '../chat.css'

type ChatThreadProps = {
  peerId?: string
  initial?: Conversation
  contact?: ChatUser
  onSummary?: (conversation: Conversation) => void
  onBack?: () => void
  actions?: ReactNode
}

type IdentityProps = { peer: ChatUser; online: boolean; typing: boolean }

function ChatIdentity({ peer, online, typing }: IdentityProps) {
  const { t } = useTranslation('social')
  return <Link className="chat-identity" to={`/profile/${encodeURIComponent(peer.id)}`}>
    <span className="chat-avatar" data-online={online}><MemberAvatar user={peer} /></span>
    <span>
      <strong>{peer.fullName}</strong>
      <small role="status" data-typing={typing}>
        {typing && <span className="chat-typing" aria-hidden="true"><i /><i /><i /></span>}
        {t(typing ? 'chat.typing' : online ? 'chat.online' : 'chat.viewProfile')}
      </small>
    </span>
  </Link>
}

/** A profile link may start a new chat before the server has created a conversation. */
function NewChatIdentity({ id, ...presence }: Omit<IdentityProps, 'peer'> & { id: string }) {
  const { t } = useTranslation('social')
  const { state } = usePublicProfile(id)
  return state.status === 'loaded' ? <ChatIdentity peer={state.profile} {...presence} />
    : <strong>{t(state.status === 'loading' ? 'chat.loading' : 'chat.unavailable')}</strong>
}

export function ChatThread({ peerId, initial, contact, onSummary, onBack, actions }: ChatThreadProps) {
  const { t } = useTranslation(['social', 'home', 'people'])
  const thread = useChatThread(peerId, initial, onSummary)
  // Polling can revoke an already open thread even if the socket event was missed.
  const isUnavailable = thread.status !== 'loading' && !thread.conversation && !thread.canCompose
  const peer = thread.conversation ? thread.conversation.peer : isUnavailable ? null : contact ?? initial?.peer
  const presence = { online: thread.online, typing: !!thread.typing }
  return <section className="chat-thread" aria-label={t('chat.messages')}>
    <header className="chat-thread-heading">
      {onBack && <button className="feed-icon-button chat-back" type="button" aria-label={t('back', { ns: 'home' })} onClick={onBack}>
        <FeedIcon name="back" />
      </button>}
      {peer ? <ChatIdentity peer={peer} {...presence} />
        : peerId && thread.status === 'ready' && !thread.conversation ? <NewChatIdentity id={peerId} {...presence} />
          : <strong>{t(thread.status === 'loading' ? 'chat.loading' : 'chat.unavailable')}</strong>}
      {actions}
    </header>
    {thread.status === 'error' && <p role="alert" className="chat-notice">{t('chat.loadError')}{' '}
      <button type="button" onClick={thread.retry}>{t('personalProfile.retry')}</button>
    </p>}
    {isUnavailable ? <div className="chat-message-area" /> : <ChatMessages thread={thread} />}
    {thread.status === 'ready' && !thread.canCompose
      ? <p role="status" className="chat-notice chat-blocked"><FeedIcon name="lock" />
        {isUnavailable ? t('blocks.noChat', { ns: 'people' }) : t('chat.blocked')}</p>
        : <ChatComposer thread={thread} receiver={peerId ?? peer?.id} />}
  </section>
}
