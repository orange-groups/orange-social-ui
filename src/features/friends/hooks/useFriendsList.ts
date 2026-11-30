import { useEffect, useRef, useState } from 'react'
import { invalidateRelationships, useRelationshipRevision } from '../relationship-store'
import { clearRelationshipFeedback, reportRelationshipConflict } from '../relationship-feedback'
import { ApiError } from '../../../lib/api-client'
import { acceptFriendRequest, cancelFriendRequest, rejectFriendRequest, removeFriend } from '../api/friend-requests.api'
import { fetchFriendsList } from '../api/friends-list.api'
import type { FriendsListKind } from '../api/friends-list.api'

type ListState = { status: 'loading' | 'error' } | {
  status: 'ready'
  page: Awaited<ReturnType<typeof fetchFriendsList>>
}

export function useFriendsList(kind: FriendsListKind, onAccepted?: () => void) {
  const revision = useRelationshipRevision()
  const [loadedRevision, setLoadedRevision] = useState(-1)
  const [state, setState] = useState<ListState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const [submittingId, setSubmittingId] = useState<string>()
  const [hasMutationError, setHasMutationError] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)
  const pendingPage = useRef<AbortController | null>(null)
  const isSubmitting = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    pendingPage.current = null
    void fetchFriendsList(kind, controller.signal).then(
      page => {
        if (controller.signal.aborted) return
        setState({ status: 'ready', page })
        setLoadedRevision(revision)
        setMore('idle')
      },
      () => {
        if (controller.signal.aborted) return
        setState({ status: 'error' })
        setLoadedRevision(revision)
      },
    )
    return () => controller.abort()
  }, [kind, attempt, revision])

  function retry() {
    controllerRef.current?.abort()
    setState({ status: 'loading' })
    setMore('idle')
    setHasMutationError(false)
    setAttempt(current => current + 1)
  }

  async function loadMore() {
    const controller = controllerRef.current
    if (!controller || controller.signal.aborted || loadedRevision !== revision || pendingPage.current || state.status !== 'ready' || !state.page.nextCursor) return
    pendingPage.current = controller
    setMore('loading')
    try {
      const next = await fetchFriendsList(kind, controller.signal, state.page.nextCursor)
      if (controller.signal.aborted) return
      setState(current => {
        if (current.status !== 'ready') return current
        const items = new Map(current.page.items.map(item => [item.id, item]))
        for (const item of next.items) items.set(item.id, item)
        return { status: 'ready', page: { ...next, items: [...items.values()] } }
      })
      setMore('idle')
    } catch {
      if (!controller.signal.aborted) setMore('error')
    } finally {
      if (pendingPage.current === controller) pendingPage.current = null
    }
  }

  async function updateRequest(requestId: string, action?: 'reject') {
    if (isSubmitting.current) return
    clearRelationshipFeedback()
    isSubmitting.current = true
    setSubmittingId(requestId)
    setHasMutationError(false)
    try {
      if (kind === 'friends') {
        await removeFriend(requestId)
      } else if (kind === 'incoming' && action === 'reject') {
        await rejectFriendRequest(requestId)
      } else if (kind === 'incoming') {
        await acceptFriendRequest(requestId)
        onAccepted?.()
      } else {
        await cancelFriendRequest(requestId)
      }
      invalidateRelationships()
      setState(current => current.status === 'ready' ? {
        ...current,
        page: { ...current.page, items: current.page.items.filter(item => item.id !== requestId) },
      } : current)
    } catch (error) {
      if (error instanceof ApiError && [404, 409, 429].includes(error.status)) {
        reportRelationshipConflict(error)
        invalidateRelationships()
        retry()
      } else setHasMutationError(true)
    } finally {
      isSubmitting.current = false
      setSubmittingId(undefined)
    }
  }

  return { state: loadedRevision === revision ? state : { status: 'loading' } as const, more, loadMore, retry, updateRequest, submittingId, hasMutationError }
}
