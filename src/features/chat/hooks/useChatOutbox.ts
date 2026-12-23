import { useEffect, useEffectEvent, useRef } from 'react'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { usePrivateDraft } from '../../../hooks/usePrivateDraft'
import { writeFailure, type WriteFailure } from '../../../lib/api-client'
import { sendMessage, type Message } from '../chat.api'
import { useChatRealtime } from '../chat-context'

type Outgoing = Pick<Message, 'id' | 'senderId' | 'content' | 'createdAt'> & {
  delivery: 'sending' | WriteFailure
  sequence?: never
}

export type ThreadMessage = Message | Outgoing

export function useChatOutbox(
  peerId: string | undefined,
  onSent: (message: Message) => void,
  onFailure: () => void,
) {
  const begin = useAccountRequest()
  const realtime = useChatRealtime()
  const [draft, setDraft] = usePrivateDraft(`chat:${peerId}`, '')
  const [outgoing, setOutgoing] = usePrivateDraft<Outgoing[]>(`chat-outbox:${peerId}`, [])
  const current = useRef(outgoing)
  const tail = useRef<Promise<void> | null>(null)
  const allowed = useRef<boolean | undefined>(undefined)
  const resume = useRef<(() => void) | null>(null)
  const lastSubmission = useRef<string | null>(null)
  const restored = useRef(outgoing.findLast(item => item.delivery !== 'sending' && item.content === draft.trim())?.id)

  // Expanding quick chat can mount the new thread before the old one cancels its sends.
  useEffect(() => { current.current = outgoing }, [outgoing])

  function update(next: Outgoing[]) {
    current.current = next
    setOutgoing(next)
  }

  function setPermission(value: boolean | undefined) {
    allowed.current = value
    if (value !== undefined) {
      resume.current?.()
      resume.current = null
    }
  }

  const cancelSending = useEffectEvent(() => {
    setPermission(false)
    // Closing or minimizing the thread cancels requests. Retain their IDs for safe retries.
    if (current.current.some(item => item.delivery === 'sending')) {
      update(current.current.map(item => item.delivery === 'sending' ? { ...item, delivery: 'error' } : item))
    }
  })
  useEffect(() => () => cancelSending(), [])

  function type(value: string) {
    lastSubmission.current = null
    restored.current = undefined
    setDraft(value)
  }

  function remove(id: string) {
    if (!current.current.some(item => item.id === id)) return
    if (restored.current === id) type('')
    update(current.current.filter(item => item.id !== id))
  }

  function reconcile(messages: Message[]) {
    if (!current.current.length) return
    // The server persists requestId as message.id. History may arrive before the POST response.
    for (const item of current.current) {
      if (messages.some(message => message.id === item.id && message.senderId === item.senderId)) remove(item.id)
    }
  }

  function send(value = draft, retryId?: string) {
    const content = value.trim()
    if (!peerId || !content || content.length > 5000) return
    const retry = current.current.find(item => item.id === (retryId ?? restored.current))
    if (retryId && (!retry || retry.delivery === 'sending' || retry.content !== content)) return
    const id = retry?.content === content ? retry.id : crypto.randomUUID()
    const request = begin()
    if (!request.userId) { request.finish(); return }

    const item: Outgoing = { id, senderId: request.userId, content, createdAt: new Date().toISOString(), delivery: 'sending' }
    update([...current.current.filter(old => old.id !== id), item])
    if (!retryId || restored.current === id) {
      type('')
      lastSubmission.current = id
    }

    // Show all bubbles immediately, but submit in order so the server assigns matching sequences.
    const previous = tail.current
    async function deliver(receiver: string) {
      try {
        if (previous) await previous
        if (!request.isCurrent()) return
        // An initial send can be composed before openChat has returned permissions.
        if (allowed.current === undefined) await new Promise<void>(resolve => { resume.current = resolve })
        if (!request.isCurrent() || !current.current.some(entry => entry.id === id)) return
        if (!allowed.current) {
          update(current.current.map(entry => entry.id === id ? { ...entry, delivery: 'error' } : entry))
          return
        }
        const ack = realtime.connected
          ? await realtime.send({ receiverId: receiver, requestId: id, content })
          : undefined
        if (!request.isCurrent() || !current.current.some(entry => entry.id === id)) return
        const message = ack ?? await sendMessage(receiver, id, content, request.signal)
        if (!request.isCurrent()) return
        onSent(message)
        remove(id)
      } catch (error) {
        if (!request.isCurrent() || !current.current.some(entry => entry.id === id)) return
        const failure = writeFailure(error)
        update(current.current.map(entry => entry.id === id ? { ...entry, delivery: failure } : entry))
        if (lastSubmission.current === id) {
          restored.current = id
          setDraft(value)
        }
        if (failure === 'error') onFailure()
      } finally {
        request.finish()
      }
    }
    const task = deliver(peerId)
    tail.current = task
    return task
  }

  const sendStatus = outgoing.at(-1)?.delivery ?? 'idle'
  return { outgoing, draft, type, send, sendStatus, reconcile, remove, setPermission }
}
