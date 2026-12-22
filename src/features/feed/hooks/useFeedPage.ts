import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { useRelationshipRevision } from '../../friends'
import { lookupPosts } from '../../posts/api/posts.api'
import type { PersonalPost } from '../../posts'
import { checkRecommendations, getFriendsFeed, getRecommendedFeed } from '../api/feed.api'

type Page = { items: PersonalPost[]; nextCursor: string | null; hasMore: boolean; mode?: 'ranked' | 'fallback'; expiresAt?: string; sessionId?: string }
type FeedKey = { key: string; attempt: number; revision: number }
type Result = FeedKey & { page?: Page; error?: boolean }

function currentResult(result: Result | undefined, { key, attempt, revision }: FeedKey) {
  return result?.key === key && result.attempt === attempt && result.revision === revision ? result : undefined
}

function prepend(posts: PersonalPost[], items: PersonalPost[]) {
  const ids = new Set(posts.map(post => post.id))
  return [...posts, ...items.filter(item => !ids.has(item.id))]
}

export function useFeedPage(mode: 'friends' | 'recommended', enabled = true) {
  const { user } = useSession(), revision = useRelationshipRevision(), key = `${user?.id}:${mode}`
  const [result, setResult] = useState<Result>(), [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error' | 'expired'>('idle'), [newPosts, setNewPosts] = useState(false)
  const request = useRef<AbortController | null>(null), pending = useRef(false)
  const latest = useRef({ result, key, attempt, revision })
  const load = mode === 'friends' ? getFriendsFeed : getRecommendedFeed
  const current = currentResult(result, { key, attempt, revision })
  useEffect(() => { latest.current = { result, key, attempt, revision } }, [result, key, attempt, revision])
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController(); request.current = controller; pending.current = false
    const previous = latest.current.result
    const view = { key, attempt, revision }
    if (currentResult(previous, view)?.page) {
      setMore(value => value === 'loading' ? 'idle' : value)
      return () => controller.abort()
    }
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    async function fetchPage() {
      try {
        let page: Page
        if (previous?.key === key && previous.attempt === attempt && previous.page) {
          // Revalidate permissions without creating a new ranked session or changing displayed order.
          const items = await lookupPosts(previous.page.items.map(post => post.id), signal, mode === 'friends')
          page = { ...previous.page, items }
        } else page = await load(signal)
        if (controller.signal.aborted) return
        // A successful publish may have landed while this first page was in flight.
        setResult(previous => {
          const published = currentResult(previous, view)?.page?.items
          return { ...view, page: published ? { ...page, items: prepend(published, page.items) } : page }
        })
        setMore('idle')
      } catch {
        if (!controller.signal.aborted) setResult(previous => ({ ...view, error: true, page: currentResult(previous, view)?.page }))
      }
    }
    void fetchPage()
    return () => controller.abort()
  // mode is fixed for each mounted feed; keys bind all private state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, revision, enabled])
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let probing = false
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || probing) return
      const view = latest.current
      const page = currentResult(view.result, view)?.page
      if (!page || (mode === 'recommended' && !page.sessionId)) return
      probing = true
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
      const probe = mode === 'recommended' && page.sessionId
        ? checkRecommendations(page.sessionId, signal).then(result => result.hasNewPosts)
        : getFriendsFeed(signal).then(next => next.items.some(item => !page.items.some(post => post.id === item.id)))
      const valid = () => !controller.signal.aborted && latest.current.attempt === view.attempt &&
        latest.current.revision === view.revision && latest.current.key === view.key
      void probe.then(found => {
        if (valid() && found) setNewPosts(true)
      }, error => {
        if (valid() && mode === 'recommended' && error instanceof ApiError && error.status === 409) setMore('expired')
      }).finally(() => { probing = false })
    }, 60000)
    return () => { controller.abort(); clearInterval(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, mode, enabled])
  async function loadMore() {
    const controller = request.current
    if (!controller || controller.signal.aborted || pending.current || !current?.page?.nextCursor || more === 'expired') return
    pending.current = true; setMore('loading')
    try {
      const page = await load(AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]), current.page.nextCursor)
      if (controller.signal.aborted) return
      setResult(previous => {
        if (!previous?.page || previous.key !== key || previous.revision !== revision || previous.attempt !== attempt) return previous
        const seen = new Set(previous.page.items.map(item => item.id))
        return { ...previous, page: { ...page, items: [...previous.page.items, ...page.items.filter(item => !seen.has(item.id))] } }
      }); setMore('idle')
    } catch (error) { if (!controller.signal.aborted) setMore(error instanceof ApiError && error.status === 409 ? 'expired' : 'error') }
    finally { if (request.current === controller) pending.current = false }
  }
  function refresh() { request.current?.abort(); setMore('idle'); setNewPosts(false); setAttempt(value => value + 1) }
  function addPublished(post: PersonalPost) {
    // The composer can finish after a manual refresh or a permissions recheck.
    const { key: activeKey, attempt, revision } = latest.current
    if (mode !== 'recommended' || key !== activeKey || post.author.id !== user?.id) return
    setResult(previous => {
      const current = currentResult(previous, { key, attempt, revision })
      const page = current?.page ?? { items: [], nextCursor: null, hasMore: false }
      return { ...current, key, attempt, revision, page: { ...page, items: prepend([post], page.items) } }
    })
  }
  function updateItems(update: (items: PersonalPost[]) => PersonalPost[]) {
    setResult(previous => previous?.key === key && previous.page ? { ...previous, page: { ...previous.page, items: update(previous.page.items) } } : previous)
  }
  return { items: current?.page?.items ?? [], isLoading: !current, hasError: !!current?.error, cursor: current?.page?.nextCursor, feedMode: current?.page?.mode, more, newPosts, refresh, loadMore, updateItems, addPublished }
}
