import { useState } from 'react'
import type { FriendSummary } from '../../friends'

export function useQuickChat() {
  const [selected, setSelected] = useState<FriendSummary>()
  const [isMinimized, setMinimized] = useState(false)

  function select(user?: FriendSummary) {
    setSelected(user)
    setMinimized(false)
  }

  return { selected, select, isMinimized, setMinimized }
}
