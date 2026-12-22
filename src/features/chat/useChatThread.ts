import { useEffect, useRef, useState } from 'react'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { usePrivateDraft } from '../../hooks/usePrivateDraft'
import { useRelationshipRevision } from '../friends'
import { messages, openChat, readMessages, sendMessage } from './chat.api'
import type { Conversation, Message } from './chat.api'
import { useChatRealtime } from './chat-context'

function merge(a: Message[], b: Message[]) { return [...new Map([...a, ...b].map(item => [item.id, item])).values()].sort((x, y) => x.sequence - y.sequence) }
export function useChatThread(peerId?: string, initial?: Conversation, onSummary?: (conversation: Conversation) => void) {
  const realtime = useChatRealtime(), relationship = useRelationshipRevision(), begin = useAccountRequest()
  const [conversation, setConversation] = useState<Conversation | null>(initial ?? null)
  const [canSend, setCanSend] = useState(false), [items, setItems] = useState<Message[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading'), [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const [cursor, setCursor] = useState<string | null>(null), [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = usePrivateDraft(`chat:${peerId ?? initial?.peer?.id ?? initial?.id}`, '')
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'error' | 'blocked'>('idle')
  const pending = useRef(false), history = useRef<Message[]>([])
  // Only history responses confirm that all messages through this ID were fetched.
  const syncedThrough = useRef<string | undefined>(undefined)
  const [unseen, setUnseen] = useState<Message[]>([])
  const summary = useRef(onSummary)
  useEffect(() => { summary.current = onSummary })
  const retry = useRef<{ content: string; id: string } | null>(null), read = useRef<string | null>(null)
  const [online, setOnline] = useState(false), [typing, setTyping] = useState(false)
  const live = useRef(realtime)
  useEffect(() => { live.current = realtime })
  const [loadedRelationship, setLoadedRelationship] = useState(-1)
  const targetPeer = peerId ?? initial?.peer?.id
  const actualPeer = conversation?.peer?.id ?? targetPeer
  useEffect(() => {
    const request = begin()
    async function synchronize() {
      try {
        const opened = targetPeer ? await openChat(targetPeer, request.signal) : { conversation: initial ? { ...initial, canSend: false } : null, canSend: false }
        if (!request.isCurrent()) return
        const conv = opened.conversation
        setConversation(conv); if (conv) summary.current?.(conv); setCanSend(opened.canSend); setLoadedRelationship(relationship)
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
          history.current = merge(history.current, received); setItems(history.current)
          if (!latest) setCursor(next.nextCursor)
        }
        setStatus('ready')
      } catch { if (request.isCurrent()) { setStatus('error'); setCanSend(false) } }
      finally { request.finish() }
    }
    void synchronize()
    return () => request.cancel()
  // Thread is remounted for each target; changes below only reconcile server state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetPeer, initial?.id, realtime.revision, relationship, attempt])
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
    try { const page = await messages(conversation.id, request.signal, { cursor }); if (!request.isCurrent()) return; history.current = merge(history.current, page.items); setItems(history.current); setCursor(page.nextCursor); setMore('idle') }
    catch { if (request.isCurrent()) setMore('error') } finally { request.finish() }
  }
  async function send() {
    if (!actualPeer || !canSend || loadedRelationship !== relationship || pending.current || !draft.trim() || draft.trim().length > 5000) return
    const content = draft.trim()
    if (retry.current?.content !== content) retry.current = { content, id: crypto.randomUUID() }
    const request = begin(); pending.current = true; setSendStatus('sending')
    try {
      const requestId = retry.current.id
      const ack = live.current.connected
        ? await live.current.send({ receiverId: actualPeer, requestId, content })
        : undefined
      if (!request.isCurrent()) return
      const message = ack ?? await sendMessage(actualPeer, requestId, content, request.signal)
      if (!request.isCurrent()) return
      history.current = merge(history.current, [message]); setItems(history.current); setDraft(''); retry.current = null; setSendStatus('idle'); live.current.emitTyping(actualPeer, false); live.current.changed()
    } catch { if (request.isCurrent()) { setSendStatus('error'); setAttempt(value => value + 1) } }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  async function markRead(messageId: string) {
    const message = history.current.find(item => item.id === messageId)
    if (message) setUnseen(previous => previous.filter(item => item.sequence > message.sequence))
    if (!conversation || read.current === messageId || document.visibilityState !== 'visible') return
    const request = begin(); read.current = messageId
    try { await readMessages(conversation.id, messageId, request.signal); if (request.isCurrent()) live.current.changed() }
    catch { if (request.isCurrent()) read.current = null } finally { request.finish() }
  }
  function type(value: string) { setDraft(value); if (actualPeer && canSend) live.current.emitTyping(actualPeer, !!value.trim()) }
  return { conversation, canSend: canSend && loadedRelationship === relationship, items, newCount: unseen.length, cursor, status, more, draft, sendStatus, online: canSend && realtime.connected && online, typing: canSend && realtime.connected && realtime.typing?.userId === actualPeer && realtime.typing?.isTyping && typing, type, send, loadMore, markRead, retry: () => setAttempt(value => value + 1) }
}
