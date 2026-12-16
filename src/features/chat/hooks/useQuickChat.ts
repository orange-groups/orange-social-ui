import { useState } from 'react'

export function useQuickChat() {
  const [selectedId, setSelectedId] = useState<string>()
  const [isMinimized, setMinimized] = useState(false)

  function select(id?: string) {
    setSelectedId(id)
    setMinimized(false)
  }

  return { selectedId, select, isMinimized, setMinimized }
}
