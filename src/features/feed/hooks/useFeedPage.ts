import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useSession } from '../../auth'
import { useRelationshipRevision } from '../../friends'
import { getPost } from '../../posts/api/posts.api'
import type { PersonalPost } from '../../posts'
import { getFriendsFeed, getRecommendedFeed } from '../api/feed.api'

type Page = { items: PersonalPost[]; nextCursor: string | null; hasMore: boolean; mode?: 'ranked' | 'fallback'; expiresAt?: string }
type Result = { key: string; attempt: number; revision: number; page?: Page; error?: boolean }
export function useFeedPage(mode: 'friends' | 'recommended') {
  const { user } = useSession(), revision = useRelationshipRevision(), key = `${user?.id}:${mode}`
  const [result, setResult] = useState<Result>(), [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error' | 'expired'>('idle'), [newPosts, setNewPosts] = useState(false)
  const request = useRef<AbortController | null>(null), pending = useRef(false), latest = useRef<Result | undefined>(undefined)
  const load = mode === 'friends' ? getFriendsFeed : getRecommendedFeed
  const current = result?.key === key && result.attempt === attempt && result.revision === revision ? result : undefined
  useEffect(() => { latest.current = result }, [result])
  useEffect(() => {
    const controller = new AbortController(); request.current = controller; pending.current = false
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    const previous = latest.current
    async function fetchPage() {
      try {
        let page: Page
        if (previous?.key === key && previous.attempt === attempt && previous.page) {
          // Revalidate permissions without creating a new ranked session or changing displayed order.
          const items: PersonalPost[] = []
          for (let offset = 0; offset < previous.page.items.length; offset += 4) {
            const batch = await Promise.all(previous.page.items.slice(offset, offset + 4).map(async post => {
              try { return await getPost(post.id, signal) }
              catch (error) { if (error instanceof ApiError && [403, 404].includes(error.status)) return null; throw error }
            }))
            items.push(...batch.filter((item): item is PersonalPost => !!item))
          }
          page = { ...previous.page, items }
        } else page = await load(signal)
        if (!controller.signal.aborted) { setResult({ key, attempt, revision, page }); setMore('idle') }
      } catch { if (!controller.signal.aborted) setResult({ key, attempt, revision, error: true }) }
    }
    void fetchPage()
    return () => controller.abort()
  // mode is fixed for each mounted feed; keys bind all private state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, revision])
  useEffect(() => {
    const controller = new AbortController()
    let probing = false
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || probing) return
      probing = true
      const pollAttempt = latest.current?.attempt
      void load(AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])).then(page => {
        const old = latest.current
        if (!controller.signal.aborted && old?.key === key && old.attempt === pollAttempt && old.page && page.items.some(item => !old.page!.items.some(post => post.id === item.id))) setNewPosts(true)
      }, () => { /* Background discovery never replaces a visible page or its error state. */ }).finally(() => { probing = false })
    }, 60000)
    return () => { controller.abort(); clearInterval(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, mode])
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
  function updateItems(update: (items: PersonalPost[]) => PersonalPost[]) {
    setResult(previous => previous?.key === key && previous.page ? { ...previous, page: { ...previous.page, items: update(previous.page.items) } } : previous)
  }
  return { items: current?.page?.items ?? [], isLoading: !current, hasError: !!current?.error, cursor: current?.page?.nextCursor, feedMode: current?.page?.mode, more, newPosts, refresh, loadMore, updateItems }
}
