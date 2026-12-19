import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import { ChatThread } from '../ChatPage'

type ChatWindowProps = {
  user: FriendSummary
  onClose: () => void
  onMinimize?: () => void
  onBack?: () => void
  expandTo: string
  onExpand: () => void
}

export function ChatWindow({ user, onClose, onMinimize, onBack, expandTo, onExpand }: ChatWindowProps) {
  const { t } = useTranslation('home')
  return <section className="chat-window" aria-label={t('chat.open', { name: user.fullName })}
    onKeyDown={event => { if (!onBack && event.key === 'Escape') onClose() }}>
    <header>
      {onBack && <button className="feed-icon-button" type="button" aria-label={t('back')} onClick={onBack}>
        <FeedIcon name="back" />
      </button>}
      <Link className="chat-header-profile" to={`/profile/${encodeURIComponent(user.id)}`}>
        <MemberAvatar user={user} /><strong>{user.fullName}</strong>
      </Link>
      <Link className="feed-icon-button chat-expand-link" to={expandTo} aria-label={t('chat.openFull')} onClick={onExpand}>
        <FeedIcon name="arrow" />
      </Link>
      {onMinimize && <button className="feed-icon-button" type="button" aria-label={t('chat.minimize')} onClick={onMinimize}>
        <FeedIcon name="minimize" />
      </button>}
      <button className="feed-icon-button" type="button" aria-label={t('close')} onClick={onClose}>
        <FeedIcon name="close" />
      </button>
    </header>
    <ChatThread peerId={user.id} compact />
  </section>
}
