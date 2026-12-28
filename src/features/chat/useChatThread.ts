import { useEffect, useRef, useState } from 'react'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { useRelationshipRevision } from '../friends'
import { messages, openChat, readMessages } from './chat.api'
import type { Conversation, Message } from './chat.api'
import { useChatRealtime } from './chat-context'
import { useChatOutbox, type ThreadMessage } from './hooks/useChatOutbox'

function merge(a: Message[], b: Message[]) { return [...new Map([...a, ...b].map(item => [item.id, item])).values()].sort((x, y) => x.sequence - y.sequence) }
export function useChatThread(peerId?: string, initial?: Conversation, onSummary?: (conversation: Conversation) => void) {
  const realtime = useChatRealtime(), relationship = useRelationshipRevision(), begin = useAccountRequest()
  const [conversation, setConversation] = useState<Conversation | null>(initial ?? null)
  const [canSend, setCanSend] = useState(false), [items, setItems] = useState<Message[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading'), [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const [cursor, setCursor] = useState<string | null>(null), [attempt, setAttempt] = useState(0)
  const history = useRef<Message[]>([])
  // Only history responses confirm that all messages through this ID were fetched.
  const syncedThrough = useRef<string | undefined>(undefined)
  const [unseen, setUnseen] = useState<Message[]>([])
  const summary = useRef(onSummary)
  useEffect(() => { summary.current = onSummary })
  const readThrough = useRef(0)
  const [online, setOnline] = useState(false), [typing, setTyping] = useState(false)
  const live = useRef(realtime)
  useEffect(() => { live.current = realtime })
  const [loadedRelationship, setLoadedRelationship] = useState(-1)
  const targetPeer = peerId ?? initial?.peer?.id
  const actualPeer = conversation?.peer?.id ?? targetPeer
  const { activePeer } = realtime
  useEffect(() => {
    activePeer.current = actualPeer
    return () => { activePeer.current = undefined }
  }, [activePeer, actualPeer])
  const canSubmit = canSend && loadedRelationship === relationship
  const canQueue = !!targetPeer && loadedRelationship !== relationship &&
    (canSend || (status === 'loading' && loadedRelationship === -1 && initial?.canSend !== false))
  const outbox = useChatOutbox(targetPeer, message => {
    history.current = merge(history.current, [message])
    setItems(history.current)
    live.current.changed()
  }, () => setAttempt(count => count + 1))

  function receive(page: Message[]) {
    history.current = merge(history.current, page)
    setItems(history.current)
    outbox.reconcile(page)
  }
  useEffect(() => {
    const request = begin()
    if (loadedRelationship !== relationship) outbox.setPermission(undefined)
    async function synchronize() {
      try {
        const opened = targetPeer ? await openChat(targetPeer, request.signal) : { conversation: initial ? { ...initial, canSend: false } : null, canSend: false }
        if (!request.isCurrent()) return
        const conv = opened.conversation
        setConversation(conv); if (conv) summary.current?.(conv); setCanSend(opened.canSend); setLoadedRelationship(relationship)
        outbox.setPermission(opened.canSend)
        if (conv) {
          const latest = syncedThrough.current
          let next = await messages(conv.id, request.signal, latest ? { after: latest } : {})
          let received = next.items
          // Drain reconnect gaps, including outages longer than a single server page.
          const seen = new Set<string>()
          while (latest && next.nextCursor && !seen.has(next.nextCursor)) {
            seen.add(next.nextCursor)
            next = await messages(conv.id, request.signal, { after: received.at(-1)?.id ?? latest })
            if (!next.items.length) break
            received = merge(received, next.items)
          }
          if (!request.isCurrent()) return
          if (latest) { const known = new Set(history.current.map(item => item.id)); const incoming = received.filter(item => !known.has(item.id) && item.senderId !== request.userId); if (incoming.length) setUnseen(previous => merge(previous, incoming)) }
          syncedThrough.current = received.at(-1)?.id ?? latest
          if (received.length) receive(received)
          if (!latest) setCursor(next.nextCursor)
        }
        setStatus('ready')
      } catch {
        if (request.isCurrent()) {
          setStatus('error')
          setCanSend(false)
          outbox.setPermission(false)
        }
      }
      finally { request.finish() }
    }
    void synchronize()
    return () => request.cancel()
  // Thread is remounted for each target; changes below only reconcile server state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetPeer, realtime.revision, relationship, attempt])
  useEffect(() => {
    if (!actualPeer || !canSend) return
    let active = true
    live.current.presence(actualPeer, value => { if (active) setOnline(value) })
    const timer = window.setInterval(() => live.current.presence(actualPeer, value => { if (active) setOnline(value) }), 15000)
    return () => { active = false; clearInterval(timer); live.current.emitTyping(actualPeer, false) }
  }, [actualPeer, canSend, realtime.connected])
  useEffect(() => {
    const event = realtime.typing
    if (!canSend || !event || event.userId !== actualPeer || !event.isTyping) return
    const expires = Date.parse(event.expiresAt) - Date.now()
    if (expires <= 0) return
    // Timer reflects a server-owned ephemeral signal.
    const start = window.setTimeout(() => setTyping(true), 0)
    const stop = window.setTimeout(() => setTyping(false), Math.min(expires, 10000))
    return () => { clearTimeout(start); clearTimeout(stop) }
  }, [realtime.typing, actualPeer, canSend])
  async function loadMore() {
    if (!conversation || !cursor || more === 'loading') return
    const request = begin(); setMore('loading')
    try { const page = await messages(conversation.id, request.signal, { cursor }); if (!request.isCurrent()) return; receive(page.items); setCursor(page.nextCursor); setMore('idle') }
    catch { if (request.isCurrent()) setMore('error') } finally { request.finish() }
  }
  function send(value = outbox.draft, retryId?: string) {
    if (!actualPeer || (!canSubmit && !canQueue)) return
    if (!retryId && canSubmit) live.current.emitTyping(actualPeer, false)
    return outbox.send(value, retryId)
  }
  async function markRead(messageId: string) {
    const message = history.current.find(item => item.id === messageId)
    if (!message || !conversation || document.visibilityState !== 'visible') return
    setUnseen(previous => previous.some(item => item.sequence <= message.sequence)
      ? previous.filter(item => item.sequence > message.sequence) : previous)
    const acknowledged = history.current.find(item => item.id === conversation.lastReadMessageId)?.sequence ?? 0
    if (message.sequence <= Math.max(readThrough.current, acknowledged)) return
    const request = begin()
    readThrough.current = message.sequence
    try { await readMessages(conversation.id, messageId, request.signal); if (request.isCurrent()) live.current.changed() }
    catch { if (request.isCurrent() && readThrough.current === message.sequence) readThrough.current = acknowledged } finally { request.finish() }
  }
  function type(value: string) {
    outbox.type(value)
    if (actualPeer && canSubmit) live.current.emitTyping(actualPeer, !!value.trim())
  }
  const visible: ThreadMessage[] = outbox.outgoing.length ? [...items, ...outbox.outgoing] : items
  return {
    conversation, canSend: canSubmit || canQueue, canCompose: canSend || canQueue, items: visible, newCount: unseen.length, cursor,
    status, more, draft: outbox.draft, sendStatus: outbox.sendStatus, dismiss: outbox.remove, online: canSend && realtime.connected && online,
    typing: canSend && realtime.connected && realtime.typing?.userId === actualPeer && realtime.typing?.isTyping && typing,
    type, send, loadMore, markRead, retry: () => setAttempt(value => value + 1),
  }
}
