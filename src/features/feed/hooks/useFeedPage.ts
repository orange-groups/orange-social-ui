import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { useRelationshipRevision } from '../../friends'
import { getPublicPosts, checkFeedPosts } from '../../posts/api/posts.api'
import type { PersonalPost } from '../../posts'
import { checkRecommendations, getFollowingFeed, getFriendsFeed, getRecommendedFeed } from '../api/feed.api'

export type FeedMode = 'friends' | 'following' | 'recommended'
type Page = { items: PersonalPost[]; nextCursor: string | null; mode?: 'ranked' | 'fallback'; expiresAt?: string; sessionId?: string }
type FeedKey = { key: string; attempt: number; revision: number }
type Result = FeedKey & { page?: Page; error?: boolean; incomplete?: boolean }

function currentResult(result: Result | undefined, { key, attempt, revision }: FeedKey) {
  return result?.key === key && result.attempt === attempt && result.revision === revision ? result : undefined
}

function rankedPageToRecheck(result: Result | undefined, { key, attempt, revision }: FeedKey) {
  if (result?.key !== key || result.attempt !== attempt || result.incomplete || result.revision === revision) return
  return result.page
}

function prepend(posts: PersonalPost[], items: PersonalPost[]) {
  const ids = new Set(posts.map(post => post.id))
  return [...posts, ...items.filter(item => !ids.has(item.id))]
}

export function useFeedPage(mode: FeedMode | 'public', enabled = true) {
  const { user } = useSession(), key = `${user?.id}:${mode}`
  const relationship = useRelationshipRevision(mode === 'following' ? 'following' : 'changes')
  const revision = mode === 'public' ? 0 : relationship
  const [result, setResult] = useState<Result>(), [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error' | 'expired'>('idle')
  const [updatedSession, setUpdatedSession] = useState<string>()
  const request = useRef<AbortController | null>(null), pending = useRef(false)
  const checkedAt = useRef(0)
  const latest = useRef({ result, key, attempt, revision })
  const load = { friends: getFriendsFeed, following: getFollowingFeed, recommended: getRecommendedFeed, public: getPublicPosts }[mode]
  const current = currentResult(result, { key, attempt, revision })
  useEffect(() => { latest.current = { result, key, attempt, revision } }, [result, key, attempt, revision])
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController(); request.current = controller; pending.current = false
    const previous = latest.current.result
    const view = { key, attempt, revision }
    const cachedPage = currentResult(previous, view)?.page
    if (cachedPage && !previous?.incomplete) {
      setMore(value => value === 'loading' ? 'idle' : value)
      const sessionId = cachedPage.sessionId
      if (mode === 'recommended' && sessionId) {
        void checkRecommendations(sessionId, controller.signal).then(result => {
          if (!controller.signal.aborted) setUpdatedSession(result.hasNewPosts ? sessionId : undefined)
        }, error => {
          if (!controller.signal.aborted && error instanceof ApiError && error.status === 409) setMore('expired')
        })
      }
      return () => controller.abort()
    }
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    async function fetchPage() {
      try {
        let page: Page
        const cached = mode === 'recommended' && rankedPageToRecheck(previous, view)
        if (cached) {
          // Revalidate permissions without creating a new ranked session or changing displayed order.
          const visible = await checkFeedPosts(cached.items, mode, signal)
          const items = cached.items.flatMap(post => visible.get(post.id) ?? [])
          page = { ...cached, items }
        } else page = await load(signal)
        if (controller.signal.aborted) return
        checkedAt.current = Date.now()
        // A successful publish may have landed while this first page was in flight.
        setResult(previous => {
          const published = currentResult(previous, view)?.page?.items
          return { ...view, page: published ? { ...page, items: prepend(published, page.items) } : page }
        })
        setMore('idle')
      } catch {
        if (!controller.signal.aborted) setResult(previous => ({ ...view, error: true, incomplete: true, page: currentResult(previous, view)?.page }))
      }
    }
    void fetchPage()
    return () => controller.abort()
  // mode is fixed for each mounted feed; keys bind all private state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, revision, enabled])
  async function loadMore() {
    const controller = request.current
    if (!enabled || !controller || controller.signal.aborted || pending.current || !current?.page?.nextCursor || more === 'expired') return
    pending.current = true; setMore('loading')
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
      // Recheck older results on demand without unmounting cards, comments or playing videos.
      const recheck = Date.now() - checkedAt.current >= 45_000
      const checked = recheck && new Set(current.page.items.map(item => item.id))
      const [page, visible] = await Promise.all([
        load(signal, current.page.nextCursor),
        recheck ? checkFeedPosts(current.page.items, mode, signal) : undefined,
      ])
      if (controller.signal.aborted) return
      if (visible) checkedAt.current = Date.now()
      setResult(previous => {
        if (!previous?.page || previous.key !== key || previous.revision !== revision || previous.attempt !== attempt) return previous
        const items = visible && checked
          ? previous.page.items.flatMap(item => checked.has(item.id) ? visible.get(item.id) ?? [] : item)
          : previous.page.items
        return { ...previous, page: { ...page, items: prepend(items, page.items) } }
      }); setMore('idle')
    } catch (error) { if (!controller.signal.aborted) setMore(error instanceof ApiError && error.status === 409 ? 'expired' : 'error') }
    finally { if (request.current === controller) pending.current = false }
  }
  function refresh() { request.current?.abort(); setMore('idle'); setAttempt(value => value + 1) }
  function addPublished(post: PersonalPost) {
    // The composer can finish after a manual refresh or a permissions recheck.
    const { key: activeKey, attempt, revision } = latest.current
    if (mode !== 'recommended' || key !== activeKey || post.author.id !== user?.id) return
    setResult(previous => {
      const current = currentResult(previous, { key, attempt, revision })
      // Publishing from the profile must not turn a never-opened feed into a complete page.
      if (!enabled && !current?.page) return previous
      const page = current?.page ?? { items: [], nextCursor: null }
      return { ...current, key, attempt, revision, incomplete: !current?.page || current.incomplete, page: { ...page, items: prepend([post], page.items) } }
    })
  }
  function updateItems(update: (items: PersonalPost[]) => PersonalPost[]) {
    setResult(previous => previous?.key === key && previous.page ? { ...previous, page: { ...previous.page, items: update(previous.page.items) } } : previous)
  }
  const isRechecking = mode === 'recommended' && !!rankedPageToRecheck(result, { key, attempt, revision })
  return {
    newPosts: !!updatedSession && updatedSession === current?.page?.sessionId && more !== 'expired',
    items: current?.page?.items ?? [], isLoading: !current, isRechecking, hasError: !!current?.error,
    cursor: current?.page?.nextCursor, feedMode: current?.page?.mode, more, refresh, loadMore, updateItems, addPublished,
  }
}
