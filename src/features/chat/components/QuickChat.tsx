import { useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useFriendsList } from '../../friends'
import { useQuickChat } from '../hooks/useQuickChat'
import { ChatContactList } from './ChatContactList'
import { ChatWindow } from './ChatWindow'
import '../quick-chat.css'

const COMPACT = window.matchMedia('(max-width: 1050px)')
function subscribe(callback: () => void) {
  COMPACT.addEventListener('change', callback)
  return () => COMPACT.removeEventListener('change', callback)
}

function focusBubble(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true })
}

export function QuickChat({ inbox }: { inbox: RefObject<HTMLDialogElement | null> }) {
  const { t } = useTranslation('home')
  const { user: me } = useSession()
  const { state, retry, loadMore, more } = useFriendsList('friends')
  const chat = useQuickChat()
  const isCompact = useSyncExternalStore(subscribe, () => COMPACT.matches)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const friends = state.status === 'ready' ? state.page.items.map(item => item.user) : []
  const isEmpty = state.status === 'ready' && !friends.length
  const people = isEmpty && me ? [me] : friends
  const active = people.find(person => person.id === chat.selectedId)
  const expandPath = active ? `/chat?user=${encodeURIComponent(active.id)}` : '/chat'

  function closeChat() {
    chat.select()
    if (isCompact) inbox.current?.close()
    else if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
    else search.current?.focus()
  }

  function closeCompactDialog() {
    if (isCompact) inbox.current?.close()
  }

  const contacts = (
    <section className="chat-contacts feed-card" aria-label={t('chat.title')}>
      <header>
        <h2>
          <FeedIcon name="chat" />
          {t('chat.title')}
        </h2>
        <div className="chat-contacts-actions">
          <Link
            className="feed-icon-button chat-expand-link"
            to={expandPath}
            aria-label={t('chat.openFull')}
            title={t('chat.openFull')}
            onClick={closeCompactDialog}
          >
            <FeedIcon name="arrow" />
          </Link>
          {isCompact && (
            <button
              type="button"
              className="feed-icon-button"
              aria-label={t('close')}
              onClick={closeChat}
            >
              <FeedIcon name="close" />
            </button>
          )}
        </div>
      </header>
      <ChatContactList
        people={people}
        status={state.status}
        isEmpty={isEmpty}
        hasMore={state.status === 'ready' && Boolean(state.page.nextCursor)}
        moreStatus={more}
        query={query}
        onQueryChange={setQuery}
        selectedId={active?.id}
        isSelectionActive={!chat.isMinimized}
        searchRef={search}
        onSelect={(user, button) => {
          opener.current = button
          chat.select(user.id)
        }}
        onRetry={retry}
        onLoadMore={() => void loadMore()}
      />
    </section>
  )

  const conversation = active && (
    <ChatWindow
      key={active.id}
      user={active}
      onClose={closeChat}
      onMinimize={!isCompact ? () => chat.setMinimized(true) : undefined}
      onBack={isCompact ? () => chat.select() : undefined}
      expandTo={expandPath}
      onExpand={closeCompactDialog}
    />
  )

  if (isCompact) {
    return (
      <dialog
        ref={inbox}
        className="chat-inbox"
        aria-label={t('chat.title')}
        onClose={() => chat.select()}
      >
        {conversation ?? contacts}
      </dialog>
    )
  }

  return (
    <>
      {contacts}
      {active &&
        (chat.isMinimized ? (
          <button
            type="button"
            className="chat-bubble"
            ref={focusBubble}
            aria-label={t('chat.open', { name: active.fullName })}
            onClick={() => chat.setMinimized(false)}
          >
            <MemberAvatar user={active} />
            <FeedIcon name="chat" />
          </button>
        ) : (
          conversation
        ))}
    </>
  )
}
