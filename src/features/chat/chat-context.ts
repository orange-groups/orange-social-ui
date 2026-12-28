import { createContext, useContext } from 'react'
import type { Message } from './chat.api'

export type OutgoingMessage = { receiverId: string; requestId: string; content: string }
export type Typing = { userId: string; isTyping: boolean; expiresAt: string }
type Realtime = {
  inboxRevision: number
  activePeer: { current: string | undefined }
  send: (payload: OutgoingMessage) => Promise<Message | undefined>
  revision: number; connected: boolean; typing: Typing | null; emitTyping: (receiverId: string, isTyping: boolean) => void; presence: (userId: string, callback: (online: boolean) => void) => void; changed: () => void }
export const ChatContext = createContext<Realtime | null>(null)
export function useChatRealtime() {
  const context = useContext(ChatContext)
  if (!context) throw new Error('Chat realtime provider required')
  return context
}
