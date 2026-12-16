import { useEffect, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { getPost } from '../api/posts.api'
import type { PersonalPost } from '../api/posts.api'

const POST_ID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
type State = { status: 'loading' | 'notFound' | 'error' } | { status: 'ready'; post: PersonalPost }

export function usePostDetail(postId: string) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const isValidId = POST_ID.test(postId)

  useEffect(() => {
    if (!isValidId) return
    const controller = new AbortController()
    void getPost(postId, controller.signal).then(
      post => { if (!controller.signal.aborted) setState({ status: 'ready', post }) },
      error => {
        if (!controller.signal.aborted) {
          setState({ status: error instanceof ApiError && error.status === 404 ? 'notFound' : 'error' })
        }
      },
    )
    return () => controller.abort()
  }, [postId, isValidId, attempt])

  function retry() {
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  function changePost(id: string, post: PersonalPost | null) {
    if (postId.toLowerCase() === id) setState(post ? { status: 'ready', post } : { status: 'notFound' })
  }

  return { state: isValidId ? state : { status: 'notFound' } as const, retry, changePost }
}
