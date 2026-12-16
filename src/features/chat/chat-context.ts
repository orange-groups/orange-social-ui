import { createContext, useContext } from 'react'
import type { ChatStore } from './types/chat.types'

export const ChatContext = createContext<ChatStore | null>(null)

export function useChatStore() {
  const value = useContext(ChatContext)
  if (!value) throw new Error('ChatProvider is missing.')
  return value
}
