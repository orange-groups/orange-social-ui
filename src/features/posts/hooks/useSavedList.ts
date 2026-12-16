import { useEffect, useState } from 'react'
import { lookupPosts, type PersonalPost } from '../api/posts.api'
import { useSavedPosts } from '../saved-posts-context'

export function useSavedList() {
  const { ids, toggleSaved, forgetSaved } = useSavedPosts()
  // Validate on entry, then handle removal and undo locally within this visit.
  const [initialIds] = useState(ids)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(initialIds.length ? 'loading' : 'ready')
  const [byId, setById] = useState(new Map<string, PersonalPost>())

  useEffect(() => {
    if (!initialIds.length) return
    const controller = new AbortController()
    void lookupPosts(initialIds, controller.signal).then(
      result => {
        if (controller.signal.aborted) return
        const visible = new Map(result.map(post => [post.id, post]))
        forgetSaved(initialIds.filter(id => !visible.has(id)))
        setById(visible)
        setStatus('ready')
      },
      () => { if (!controller.signal.aborted) setStatus('error') },
    )
    return () => controller.abort()
  }, [initialIds, attempt, forgetSaved])

  function retry() {
    setStatus('loading')
    setAttempt(current => current + 1)
  }

  return { status, retry, toggleSaved, posts: ids.flatMap(id => byId.get(id) ?? []) }
}
