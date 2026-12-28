import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import { API_BASE_URL, getAccessToken } from '../../lib/api-client'
import { getSession, subscribeSession } from '../auth/session.store'

import { ChatContext as Context } from './chat-context'
import { createTypingSignal } from './typing-signal'
import type { Message } from './chat.api'
import type { OutgoingMessage, Typing } from './chat-context'
export function ChatRealtimeProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0), [connected, setConnected] = useState(false), [typing, setTyping] = useState<Typing | null>(null)
  const [inboxRevision, setInboxRevision] = useState(0)
  const activePeer = useRef<string | undefined>(undefined)
  const socket = useRef<Socket | null>(null)
  const typingSignal = useRef<ReturnType<typeof createTypingSignal> | null>(null)
  useEffect(() => {
    const account = getSession().user?.id
    const origin = new URL(API_BASE_URL || '/', window.location.origin).origin
    const client = io(`${origin}/chat`, { transports: ['websocket'], autoConnect: false, auth: callback => callback({ token: getAccessToken() }) })
    socket.current = client
    const signal = createTypingSignal((receiverId, isTyping) => {
      if (client.connected) client.volatile.emit('chat:typing', { receiverId, isTyping })
    })
    typingSignal.current = signal
    let token = getAccessToken()
    const changed = () => setRevision(value => value + 1)
    const syncInbox = () => { changed(); setInboxRevision(value => value + 1) }
    const online = () => { setConnected(true); syncInbox() }
    const offline = () => { signal.reset(); setConnected(false); setTyping(null) }
    const typed = (value: Typing) => setTyping(value)
    client.on('connect', online); client.on('disconnect', offline); client.on('connect_error', offline)
    client.on('chat:changed', syncInbox); client.on('chat:typing', typed)
    client.connect()
    const unsubscribe = subscribeSession(() => {
      if (getSession().user?.id !== account) { client.disconnect(); return }
      if (token !== getAccessToken()) { token = getAccessToken(); client.disconnect().connect() }
    })
    const visibility = () => {
      if (document.visibilityState !== 'visible' || getSession().user?.id !== account) return
      if (client.connected) changed()
      else {
        if (!client.active && getAccessToken()) client.connect()
        syncInbox()
      }
    }
    const poll = window.setInterval(visibility, 10000)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      unsubscribe()
      clearInterval(poll)
      document.removeEventListener('visibilitychange', visibility)
      signal.reset()
      typingSignal.current = null
      client.removeAllListeners()
      client.disconnect()
      socket.current = null
    }
  }, [])
  async function send(payload: OutgoingMessage): Promise<Message | undefined> {
    const client = socket.current
    if (!client?.connected) return
    try {
      const ack: Message | undefined = await client.timeout(5000).emitWithAck('chat:send', payload)
      if (ack && ack.id === payload.requestId && ack.senderId === getSession().user?.id &&
        ack.content === payload.content && ack.conversationId && Number.isSafeInteger(ack.sequence)) return ack
    } catch {
      // A missing acknowledgement can follow a successful commit. Reuse the same ID over HTTP.
      return
    }
  }

  return <Context.Provider value={{
    revision, inboxRevision, activePeer, connected, typing, send,
    changed: () => setRevision(value => value + 1),
    emitTyping: (receiverId, isTyping) => {
      if (socket.current?.connected) typingSignal.current?.update(receiverId, isTyping)
    },
    presence: (userId, callback) => {
      const client = socket.current
      if (!client?.connected) return
      client.timeout(3000).emit('chat:presence', { userId }, (error: Error | null, result: { userId: string; online: boolean }) => {
        if (!error && result?.userId === userId) callback(result.online)
      })
    },
  }}>{children}</Context.Provider>
}
