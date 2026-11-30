import { createContext, useContext } from 'react'
export type Typing = { userId: string; isTyping: boolean; expiresAt: string }
type Realtime = { revision: number; connected: boolean; typing: Typing | null; emitTyping: (receiverId: string, isTyping: boolean) => void; presence: (userId: string, callback: (online: boolean) => void) => void; changed: () => void }
export const ChatContext = createContext<Realtime | null>(null)
export function useChatRealtime() {
  const context = useContext(ChatContext)
  if (!context) throw new Error('Chat realtime provider required')
  return context
}
