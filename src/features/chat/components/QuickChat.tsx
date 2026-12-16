import { useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useFriendsList } from '../../friends'
import { useQuickChat } from '../hooks/useQuickChat'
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
  const visible = people.filter(user =>
    `${user.fullName} @${user.username}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))

  function closeChat() {
    chat.select()
    if (isCompact) inbox.current?.close()
    else if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
    else search.current?.focus()
  }

  const contacts = <section className="chat-contacts feed-card" aria-label={t('chat.title')}>
    <header>
      <h2><FeedIcon name="chat" />{t('chat.title')}</h2>
      {isCompact && <button type="button" className="feed-icon-button" aria-label={t('close')} onClick={closeChat}><FeedIcon name="close" /></button>}
    </header>
    {friends.length > 0 && <label className="chat-search">
      <FeedIcon name="search" />
      <input ref={search} type="search" placeholder={t('chat.search')} aria-label={t('chat.search')}
        value={query} onChange={event => setQuery(event.target.value)} />
    </label>}
    <div className="chat-list">
      {state.status === 'loading' && <p role="status">{t('friendFeed.peopleLoading')}</p>}
      {state.status === 'error' && <p role="alert">{t('friendFeed.peopleError')} <button type="button" onClick={retry}>{t('friendFeed.retry')}</button></p>}
      {isEmpty && <p>{t('chat.empty')}</p>}
      {!!friends.length && !visible.length && <p role="status">{t('chat.noMatch')}</p>}
      {visible.map(user => {
        const thread = chat.threads[user.id]
        const last = thread?.messages.at(-1)
        const label = isEmpty ? t('chat.try') : user.fullName
        return <button className="chat-contact" type="button" key={user.id} aria-label={isEmpty ? label : t('chat.open', { name: label })}
          aria-pressed={active?.id === user.id && !chat.isMinimized} onClick={event => {
            opener.current = event.currentTarget
            chat.select(user.id)
          }}>
          <MemberAvatar user={user} />
          <span><strong>{label}</strong>
            <small>{thread?.draft.trim() ? `${t('chat.draft')}: ${thread.draft}` : last ? `${t('you')}: ${last.text}` : `@${user.username}`}</small>
          </span>
          <FeedIcon name="comment" />
        </button>
      })}
      {state.status === 'ready' && state.page.nextCursor &&
        <button type="button" disabled={more === 'loading'} onClick={() => void loadMore()}>
          {t(more === 'error' ? 'friendFeed.retry' : more === 'loading' ? 'friendFeed.peopleLoading' : 'friendFeed.more')}
        </button>}
    </div>
  </section>

  const conversation = active && <ChatWindow key={active.id} user={active} chat={chat} onClose={closeChat}
    onBack={isCompact ? () => chat.select() : undefined} />

  if (isCompact) return <dialog ref={inbox} className="chat-inbox" aria-label={t('chat.title')} onClose={() => chat.select()}>
    {conversation ?? contacts}
  </dialog>

  return <>
    {contacts}
    {active && (chat.isMinimized
      ? <button type="button" className="chat-bubble" ref={focusBubble}
          aria-label={t('chat.open', { name: active.fullName })}
          onClick={() => chat.setMinimized(false)}><MemberAvatar user={active} /><FeedIcon name="chat" /></button>
      : conversation)}
  </>
}
