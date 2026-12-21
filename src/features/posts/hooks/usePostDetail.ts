import { useEffect, useState } from 'react'
import { useSession } from '../../auth'
import { useRelationshipRevision } from '../../friends'
import { ApiError } from '../../../lib/api-client'
import { getPost } from '../api/posts.api'
import type { PersonalPost } from '../api/posts.api'

const POST_ID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
type State = { status: 'loading' | 'notFound' | 'error' } | { status: 'ready'; post: PersonalPost }

export function usePostDetail(postId: string) {
  const { user, status } = useSession()
  const audience = user ? 'member' : 'guest'
  const revision = useRelationshipRevision()
  const requestKey = `${user?.id}:${postId}:${revision}`
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const isValidId = POST_ID.test(postId)

  useEffect(() => {
    if (!isValidId) return
    const controller = new AbortController()
    void getPost(postId, controller.signal, audience).then(
      post => {
        if (controller.signal.aborted) return
        setState({ status: 'ready', post })
        setLoadedKey(requestKey)
      },
      error => {
        if (!controller.signal.aborted) {
          setLoadedKey(requestKey)
          setState({ status: error instanceof ApiError && error.status === 404 ? 'notFound' : 'error' })
        }
      },
    )
    return () => controller.abort()
  }, [postId, isValidId, attempt, requestKey, audience])

  function retry() {
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  // A guest 404 can still be a friends-only post once the session is restored.
  const pending = loadedKey !== requestKey || (status === 'checking' && state.status === 'notFound')
  return { state: !isValidId ? { status: 'notFound' } as const : pending ? { status: 'loading' } as const : state, retry }
}
