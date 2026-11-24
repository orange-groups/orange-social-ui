import { useEffect, useRef, useState } from 'react'
import { getFriendsFeed } from '../api/feed.api'

type FeedState = { status: 'loading' | 'error' }
  | { status: 'ready'; page: Awaited<ReturnType<typeof getFriendsFeed>> }

export function useFriendsFeed() {
  const [state, setState] = useState<FeedState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const request = useRef<AbortController | null>(null)
  const pendingPage = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    void getFriendsFeed(controller.signal).then(
      page => { if (!controller.signal.aborted) setState({ status: 'ready', page }) },
      () => { if (!controller.signal.aborted) setState({ status: 'error' }) },
    )
    return () => controller.abort()
  }, [attempt])

  function refresh() {
    request.current?.abort()
    pendingPage.current = null
    setState({ status: 'loading' })
    setMore('idle')
    setAttempt(current => current + 1)
  }

  async function loadMore() {
    const controller = request.current
    if (!controller || controller.signal.aborted || pendingPage.current || state.status !== 'ready' || !state.page.nextCursor) return
    const cursor = state.page.nextCursor
    pendingPage.current = controller
    setMore('loading')
    try {
      const next = await getFriendsFeed(controller.signal, cursor)
      if (controller.signal.aborted) return
      setState(current => {
        if (current.status !== 'ready') return current
        const seen = new Set(current.page.items.map(post => post.id))
        return { status: 'ready', page: { ...next, items: [...current.page.items, ...next.items.filter(post => !seen.has(post.id))] } }
      })
      setMore('idle')
    } catch {
      if (!controller.signal.aborted) setMore('error')
    } finally {
      if (pendingPage.current === controller) pendingPage.current = null
    }
  }

  return { state, refresh, loadMore, more }
}
