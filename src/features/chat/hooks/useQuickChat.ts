import { useState } from 'react'

type PreviewMessage = { text: string; createdAt: number; id: number }
type Conversation = { draft: string; messages: PreviewMessage[] }
const EMPTY: Conversation = { draft: '', messages: [] }

export function useQuickChat() {
  const [selectedId, setSelectedId] = useState<string>()
  const [isMinimized, setMinimized] = useState(false)
  const [threads, setThreads] = useState<Record<string, Conversation>>({})

  function select(id?: string) {
    setSelectedId(id)
    setMinimized(false)
  }

  function update(change: (thread: Conversation) => Conversation) {
    if (!selectedId) return
    setThreads(current => ({ ...current, [selectedId]: change(current[selectedId] ?? EMPTY) }))
  }

  function send() {
    const createdAt = Date.now()
    update(thread => {
      const text = thread.draft.trim()
      if (!text) return thread
      const message = { id: thread.messages.length + 1, createdAt, text }
      return { draft: '', messages: [...thread.messages, message] }
    })
  }

  return {
    selectedId, select, isMinimized, setMinimized, threads, send,
    thread: selectedId ? threads[selectedId] ?? EMPTY : EMPTY,
    setDraft: (draft: string) => update(thread => ({ ...thread, draft })),
  }
}
