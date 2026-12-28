import { useEffect, useRef } from 'react'
import { conversations, type ChatUser } from '../chat.api'
import { useChatRealtime } from '../chat-context'

export type MessageAlert = { id: string; actor: ChatUser; chat: true }

export function useIncomingMessages(enqueue: (alerts: MessageAlert[]) => void) {
  const { inboxRevision, activePeer } = useChatRealtime()
  const latest = useRef(new Map<string, number>())
  const initialized = useRef(false)
  const refresh = useRef<() => void>(() => {})

  // Finish the initial snapshot even if another event arrives while loading.
  useEffect(() => {
    const controller = new AbortController()
    let syncing = false, pending = false
    async function sync() {
      if (syncing) {
        pending = true
        return
      }
      syncing = true
      do {
        pending = false
        try {
          const { items } = await conversations(controller.signal)
          if (controller.signal.aborted) return
          const alerts: MessageAlert[] = []
          for (const { id, latestMessage, unreadCount, peer } of items) {
            if (!latestMessage) continue
            const previous = latest.current.get(id) ?? 0
            if (latestMessage.sequence <= previous) continue
            latest.current.set(id, latestMessage.sequence)
            // chat:changed also fires for read receipts and our own sends.
            if (!initialized.current || !unreadCount || !peer || peer.id !== latestMessage.senderId) continue
            if (activePeer.current === peer.id && document.hasFocus()) continue
            alerts.push({ id: latestMessage.id, actor: peer, chat: true })
          }
          initialized.current = true
          if (alerts.length) enqueue(alerts)
        } catch {
          // Keep the previous snapshot until the next sync.
        }
      } while (pending && !controller.signal.aborted)
      syncing = false
    }
    refresh.current = sync
    return () => controller.abort()
  }, [activePeer, enqueue])

  useEffect(() => { refresh.current() }, [inboxRevision])
}
