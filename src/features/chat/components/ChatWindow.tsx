import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendSummary } from '../../friends'
import { ChatThread } from './ChatThread'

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
    <ChatThread peerId={user.id} contact={user} onBack={onBack} actions={<>
      <Link className="feed-icon-button chat-expand-link" to={expandTo} aria-label={t('chat.openFull')} title={t('chat.openFull')} onClick={onExpand}>
        <FeedIcon name="expand" />
      </Link>
      {onMinimize && <button className="feed-icon-button" type="button" aria-label={t('chat.minimize')} title={t('chat.minimize')} onClick={onMinimize}>
        <FeedIcon name="minimize" />
      </button>}
      <button className="feed-icon-button" type="button" aria-label={t('close')} title={t('close')} onClick={onClose}>
        <FeedIcon name="close" />
      </button>
    </>} />
  </section>
}
