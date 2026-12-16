import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChatContext } from '../chat-context'
import { EMPTY_CONVERSATION } from '../types/chat.types'
import type { Conversation } from '../types/chat.types'

export function ChatProvider({ children }: { children: ReactNode }) {
  const [threads, setThreads] = useState<Record<string, Conversation>>({})

  function setDraft(contactId: string, draft: string) {
    setThreads(current => {
      const existing = current[contactId] ?? EMPTY_CONVERSATION
      if (existing.draft === draft) return current
      return { ...current, [contactId]: { ...existing, draft } }
    })
  }

  function sendMessage(contactId: string) {
    const createdAt = Date.now()
    setThreads(current => {
      const existing = current[contactId] ?? EMPTY_CONVERSATION
      const text = existing.draft.trim()
      if (!text) return current
      const nextMessage = {
        id: existing.messages.length + 1,
        createdAt,
        text,
      }
      return {
        ...current,
        [contactId]: {
          draft: '',
          messages: [...existing.messages, nextMessage],
        },
      }
    })
  }

  return <ChatContext.Provider value={{ threads, setDraft, sendMessage }}>{children}</ChatContext.Provider>
}
