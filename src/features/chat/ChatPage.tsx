import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { useRelationshipRevision } from '../friends'
import { FeedIcon } from '../feed/components/FeedIcon'
import { conversations, type ChatUser, type Conversation } from './chat.api'
import { useChatRealtime } from './chat-context'
import { ChatThread } from './components/ChatThread'
import { ConversationList, NewChatContacts } from './components/ConversationList'
import './chat.css'

function useConversations() {
  const { user } = useSession()
  const { revision } = useChatRealtime()
  const access = useRelationshipRevision('blocks')
  const list = usePagedResource(`chat:${user?.id}:${access}`, conversations)
  const update = useRef(list.updateItems)
  useEffect(() => { update.current = list.updateItems })
  useEffect(() => {
    if (!revision) return
    const controller = new AbortController()
    void conversations(controller.signal).then(page => {
      if (!controller.signal.aborted) update.current(items => {
        const merged = new Map([...items, ...page.items].map(item => [item.id, item]))
        return [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      })
    }, () => { /* Keep the current list during a temporary connection failure. */ })
    return () => controller.abort()
  }, [revision, access])
  return list
}

export function ChatPage() {
  const { t } = useTranslation(['social', 'home'])
  const { connected } = useChatRealtime()
  const [params, setParams] = useSearchParams()
  const peerId = params.get('with') || params.get('user') || undefined
  const [contact, setContact] = useState<ChatUser>()
  const [archived, setArchived] = useState<Conversation>()
  const [showFriends, setShowFriends] = useState(false)
  const list = useConversations()
  const active = peerId ? list.items.find(item => item.peer?.id === peerId) : archived
  const isOpen = Boolean(peerId || active)
  const opener = useRef<HTMLButtonElement | null>(null)
  const recent = useRef<HTMLButtonElement>(null)
  const friends = useRef<HTMLButtonElement>(null)
  usePageTitle(t('chat.title'))

  function open(user: ChatUser | null, button: HTMLButtonElement, conversation?: Conversation) {
    opener.current = button
    setContact(user ?? undefined)
    setArchived(user ? undefined : conversation)
    setParams(user ? { with: user.id } : {}, { replace: isOpen })
  }

  function back() {
    setArchived(undefined)
    setParams({}, { replace: true })
    requestAnimationFrame(() => {
      const trigger = opener.current?.isConnected ? opener.current : (showFriends ? friends : recent).current
      trigger?.focus({ preventScroll: true })
    })
  }

  const refresh = t('friendFeed.refresh', { ns: 'home' })
  return <section className="chat-page" data-open={isOpen} aria-label={t('chat.title')}>
    <nav className="chat-sidebar" aria-label={t('chat.conversations')}>
      <header>
        <h1>{t('chat.title')}</h1>
        <span className="chat-connection" data-online={connected} role="status" title={t(connected ? 'chat.connected' : 'chat.reconnecting')}>
          <span className="sr-only">{t(connected ? 'chat.connected' : 'chat.reconnecting')}</span>
        </span>
        {!showFriends && <button className="feed-icon-button" type="button" disabled={list.isLoading}
          aria-label={refresh} title={refresh} onClick={list.refresh}><FeedIcon name="refresh" /></button>}
        {!showFriends && <button type="button" className="feed-icon-button" aria-label={t('chat.new')} title={t('chat.new')}
          onClick={() => { setShowFriends(true); friends.current?.focus() }}><FeedIcon name="edit" /></button>}
      </header>
      {!connected && <p className="chat-notice">{t('chat.reconnecting')}</p>}
      <div className="chat-tabs" role="group" aria-label={t('chat.conversations')}>
        <button type="button" ref={recent} aria-pressed={!showFriends} onClick={() => setShowFriends(false)}>{t('chat.recent')}</button>
        <button type="button" ref={friends} aria-pressed={showFriends} onClick={() => setShowFriends(true)}>{t('chat.friends')}</button>
      </div>
      {showFriends
        ? <NewChatContacts peerId={peerId} onSelect={open} />
        : <ConversationList list={list} activeId={active?.id} onSelect={open} onStart={() => setShowFriends(true)} />}
    </nav>
    {isOpen ? <ChatThread key={peerId ?? active?.id} peerId={peerId} initial={active} onBack={back}
      contact={contact?.id === peerId ? contact : undefined}
      onSummary={summary => list.updateItems(items => items.map(item => item.id === summary.id ? summary : item))} />
      : <div className="chat-welcome">
        <div className="chat-welcome-icon" aria-hidden="true"><FeedIcon name="chat" /><FeedIcon name="heart" /></div>
        <h2>{t(showFriends ? 'chat.new' : 'chat.welcome')}</h2>
        <p>{t(showFriends ? 'chat.pickFriend' : 'chat.choose')}</p>
        {!showFriends && <button className="feed-primary" type="button" onClick={() => {
          setShowFriends(true)
          friends.current?.focus()
        }}><FeedIcon name="plus" />{t('chat.new')}</button>}
      </div>}
  </section>
}
