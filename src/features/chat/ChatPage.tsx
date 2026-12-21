import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { conversations } from './chat.api'
import type { Conversation } from './chat.api'
import { useChatRealtime } from './chat-context'
import { useChatThread } from './useChatThread'
import './chat.css'

export function ChatPage() {
  const { user } = useSession(), { t } = useTranslation('social'), realtime = useChatRealtime()
  const [params, setParams] = useSearchParams()
  const peer = params.get('with') ?? params.get('user') ?? undefined
  const [selected, setSelected] = useState<Conversation>()
  const load = useCallback((signal: AbortSignal, cursor?: string) => conversations(signal, cursor), [])
  const list = usePagedResource(`chat:${user?.id}`, load)
  const update = useRef(list.updateItems)
  useEffect(() => { update.current = list.updateItems })
  usePageTitle(t('chat.title'))
  useEffect(() => {
    const controller = new AbortController()
    void conversations(controller.signal).then(page => {
      if (!controller.signal.aborted) update.current(items => {
        const merged = new Map([...items, ...page.items].map(item => [item.id, item]))
        return [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      })
    }, () => { /* Initial loading/retry owns list error feedback. */ })
    return () => controller.abort()
  }, [realtime.revision])
  const active = list.items.find(item => item.id === selected?.id) ?? selected
  return <section className="social-card chat-page">
    <h1>{t('chat.title')}</h1>
    <p role="status">{t(realtime.connected ? 'chat.connected' : 'chat.reconnecting')}</p>
    <div className="chat-columns"><nav aria-label={t('chat.conversations')}>
      <button className="feature-control" type="button" disabled={list.isLoading} onClick={list.refresh}>
        {list.hasError ? t('personalProfile.retry') : t('friendFeed.refresh', { ns: 'home' })}
      </button>
      {list.isLoading && <p role="status">{t('personalProfile.loading')}</p>}
      {list.hasError && <p role="alert">{t('chat.loadError')}</p>}
      {!list.isLoading && !list.hasError && !list.items.length && <p>{t('chat.empty')}</p>}
      {list.items.map(item => <button type="button" className="feature-control chat-conversation" key={item.id} aria-pressed={active?.id === item.id || peer === item.peer?.id} onClick={() => { setSelected(item); setParams({}) }}>
        <strong>{item.peer?.fullName ?? t('chat.unavailable')}</strong>
        <span>{item.latestMessage?.content}</span><small>{item.latestMessage && new Date(item.latestMessage.createdAt).toLocaleString()}</small>
        {item.unreadCount > 0 && <b aria-label={t('chat.unread', { count: item.unreadCount })}>{item.unreadCount}</b>}
      </button>)}
      {list.more === 'error' && <p role="alert">{t('chat.loadError')}</p>}
      {list.cursor && <button className="feature-control" type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t('chat.more')}</button>}
    </nav>
    {peer || active ? <ChatThread key={peer ?? active?.id} peerId={peer} initial={peer ? undefined : active} onSummary={summary => list.updateItems(items => items.map(item => item.id === summary.id ? summary : item))} /> : <p>{t('chat.choose')}</p>}
    </div>
  </section>
}
export function ChatThread({ peerId, initial, onSummary, compact = false }: { peerId?: string; initial?: Conversation; onSummary?: (conversation: Conversation) => void; compact?: boolean }) {
  const { t } = useTranslation('social'), { user } = useSession(), thread = useChatThread(peerId, initial, onSummary)
  const viewport = useRef<HTMLDivElement>(null), mark = useRef(thread.markRead)
  const latest = thread.items.at(-1)
  const lastSeen = useRef<string | undefined>(undefined)
  useEffect(() => {
    const root = viewport.current
    if (!root || !latest || latest.id === lastSeen.current) return
    if (!lastSeen.current || latest.senderId === user?.id) root.scrollTop = root.scrollHeight
    lastSeen.current = latest.id
  }, [latest, user?.id])
  useEffect(() => { mark.current = thread.markRead })
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null), realtime = useChatRealtime()
  useEffect(() => {
    const root = viewport.current
    if (!root) return
    const markVisible = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      const bounds = root.getBoundingClientRect()
      const visible = [...root.querySelectorAll<HTMLElement>('[data-message]')].filter(node => {
        const box = node.getBoundingClientRect(); return box.bottom > bounds.top && box.bottom <= bounds.bottom && box.top >= bounds.top
      })
      const last = visible.at(-1)?.dataset.message
      if (last) void mark.current(last)
    }
    const observer = new IntersectionObserver(markVisible, { root, threshold: 1 })
    root.querySelectorAll('[data-message]').forEach(node => observer.observe(node))
    document.addEventListener('visibilitychange', markVisible); window.addEventListener('focus', markVisible)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', markVisible); window.removeEventListener('focus', markVisible) }
  }, [thread.items, thread.conversation?.id])
  useEffect(() => () => { if (typingTimeout.current) clearTimeout(typingTimeout.current) }, [])
  async function older() {
    const root = viewport.current, height = root?.scrollHeight ?? 0, top = root?.scrollTop ?? 0
    await thread.loadMore()
    requestAnimationFrame(() => { if (root) root.scrollTop = top + root.scrollHeight - height })
  }
  const peerRead = thread.items.find(item => item.id === thread.conversation?.peerLastReadMessageId)?.sequence
  return <section className="chat-thread" aria-label={t('chat.messages')}>
    {!compact && <h2>{thread.conversation?.peer?.fullName ?? t('chat.messages')}</h2>}
    <p role="status">{thread.online ? t('chat.online') : t('chat.presenceUnknown')}{thread.typing && ` · ${t('chat.typing')}`}</p>
    {thread.status === 'loading' && <p role="status">{t('personalProfile.loading')}</p>}
    {thread.status === 'error' && <p role="alert">{t('chat.loadError')} <button className="feature-control" type="button" onClick={thread.retry}>{t('personalProfile.retry')}</button></p>}
    <div className="chat-history" ref={viewport} tabIndex={0} aria-label={t('chat.messages')}>
      {thread.cursor && <button className="feature-control" type="button" disabled={thread.more === 'loading'} onClick={() => void older()}>{t('chat.older')}</button>}
      {thread.more === 'error' && <p role="alert">{t('chat.loadError')}</p>}
      <ol>{thread.items.map(message => <li key={message.id} data-message={message.id} className={message.senderId === user?.id ? 'chat-own' : ''}>
        <p>{message.content}</p><small><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
          {message.senderId === user?.id && ` · ${t(peerRead !== undefined && message.sequence <= peerRead ? 'chat.read' : 'chat.sent')}`}</small>
      </li>)}</ol>
    </div>
    {thread.newCount > 0 && <p role="status">{t('chat.newMessages', { count: thread.newCount })}</p>}
    {thread.items.length > 0 && <button className="feature-control" type="button" onClick={() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight, behavior: 'smooth' })}>{t('chat.latest')}</button>}
    {!thread.canSend && thread.status !== 'loading' && <p role="status">{t('chat.blocked')}</p>}
    <form onSubmit={event => { event.preventDefault(); void thread.send() }}>
      <label><span className={compact ? 'sr-only' : undefined}>{t('chat.compose')}</span><textarea className="feature-field" placeholder={t('chat.compose')} rows={compact ? 1 : 3} value={thread.draft} maxLength={5000} disabled={!thread.canSend || thread.sendStatus === 'sending'} onKeyDown={event => {
        if (compact && event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          void thread.send()
        }
      }} onChange={event => {
        thread.type(event.target.value)
        if (typingTimeout.current) clearTimeout(typingTimeout.current)
        const receiver = peerId ?? thread.conversation?.peer?.id
        if (receiver) typingTimeout.current = setTimeout(() => realtime.emitTyping(receiver, false), 2500)
      }} /></label>
      <button className="feature-control feed-primary" disabled={!thread.canSend || !thread.draft.trim() || thread.sendStatus === 'sending'}>{t(thread.sendStatus === 'sending' ? 'chat.sending' : thread.sendStatus === 'error' ? 'chat.retrySend' : 'chat.send')}</button>
      {thread.sendStatus === 'error' && <p role="alert">{t('chat.sendError')}</p>}
    </form>
  </section>
}
