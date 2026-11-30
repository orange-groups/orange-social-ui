import { useEffect, useRef, useState } from 'react'
import { useRelationshipRevision } from '../../friends'
import { searchUsers } from '../api/users.api'
import type { UserSearchPageData } from '../api/users.api'

type SearchState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; page: UserSearchPageData }

export function useUserSearch(query: string) {
  const revision = useRelationshipRevision()
  const [loadedRevision, setLoadedRevision] = useState(-1)
  const [state, setState] = useState<SearchState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [moreStatus, setMoreStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const controllerRef = useRef<AbortController | null>(null)
  const pendingPage = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    pendingPage.current = null
    void searchUsers(query, controller.signal).then(
      page => {
        if (controller.signal.aborted) return
        setState({ status: 'ready', page })
        setLoadedRevision(revision)
        setMoreStatus('idle')
      },
      () => {
        if (controller.signal.aborted) return
        setState({ status: 'error' })
        setLoadedRevision(revision)
      },
    )
    return () => controller.abort()
  }, [query, attempt, revision])

  function retry() {
    controllerRef.current?.abort()
    setMoreStatus('idle')
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  async function loadMore() {
    const controller = controllerRef.current
    if (!controller || controller.signal.aborted || loadedRevision !== revision || pendingPage.current || state.status !== 'ready' || !state.page.nextCursor) return
    pendingPage.current = controller
    setMoreStatus('loading')
    try {
      const next = await searchUsers(query, controller.signal, state.page.nextCursor)
      if (controller.signal.aborted) return
      setState(current => {
        if (current.status !== 'ready') return current
        const items = new Map(current.page.items.map(user => [user.id, user]))
        for (const user of next.items) items.set(user.id, user)
        return { status: 'ready', page: { ...next, items: [...items.values()] } }
      })
      setMoreStatus('idle')
    } catch {
      if (!controller.signal.aborted) setMoreStatus('error')
    } finally {
      if (pendingPage.current === controller) pendingPage.current = null
    }
  }

  return { state: loadedRevision === revision ? state : { status: 'loading' } as const, retry, loadMore, moreStatus }
}
