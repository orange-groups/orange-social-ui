import { useEffect, useState } from 'react'
import { useRelationshipRevision, type FriendSummary } from '../../friends'
import { openChat } from '../chat.api'

export function useQuickChat() {
  const access = useRelationshipRevision('blocks')
  const [selection, setSelection] = useState<{ user: FriendSummary; access: number }>()
  const [isMinimized, setMinimized] = useState(false)

  // A minimized chat has no mounted thread to recheck its permissions.
  useEffect(() => {
    if (!selection || selection.access === access) return
    const controller = new AbortController()
    void openChat(selection.user.id, controller.signal).then(
      ({ conversation, canSend }) => {
        if (controller.signal.aborted) return
        setSelection(conversation || canSend ? { user: selection.user, access } : undefined)
      },
      () => { if (!controller.signal.aborted) setSelection(undefined) },
    )
    return () => controller.abort()
  }, [access, selection])

  function select(user?: FriendSummary) {
    setSelection(user ? { user, access } : undefined)
    setMinimized(false)
  }

  return { selected: selection?.user, select, isMinimized, setMinimized }
}
