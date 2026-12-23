import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { usePrivateDraft } from '../../../hooks/usePrivateDraft'
import { writeFailure, type WriteFailure } from '../../../lib/api-client'
import { patchPostSnapshot } from '../post-state'
import { useRelationshipRevision } from '../../friends'
import { useEffect, useRef, useState } from 'react'
import { createPostComment, getPostComments } from '../api/post-comments.api'
import type { PostComment } from '../api/post-comments.api'
import type { PersonalPost } from '../api/posts.api'

type State = { status: 'loading' | 'error' }
  | { status: 'ready'; items: PostComment[]; cursor: string | null }

function newRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function usePostComments(post: PersonalPost, isOpen: boolean) {
  const access = useRelationshipRevision('blocks')
  const [loadedAccess, setLoadedAccess] = useState(access)
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = usePrivateDraft(`comment:${post.id}`, '')
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | WriteFailure>('idle')
  const [moreStatus, setMoreStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [localCount, setLocalCount] = useState<{ source: PersonalPost; count: number }>()
  const controllerRef = useRef<AbortController | null>(null)
  const moreRef = useRef<AbortController | null>(null)
  const pending = useRef(false)
  const begin = useAccountRequest()
  const requestId = useRef<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const controller = new AbortController()
    controllerRef.current = controller
    void getPostComments(post.id, controller.signal).then(
      page => {
        if (controller.signal.aborted) return
        setState({ status: 'ready', items: page.items, cursor: page.nextCursor })
        setLoadedAccess(access)
        setMoreStatus('idle')
      },
      () => {
        if (controller.signal.aborted) return
        setState({ status: 'error' })
        setLoadedAccess(access)
      },
    )
    return () => controller.abort()
  }, [post.id, isOpen, attempt, access])

  async function loadMore() {
    const controller = controllerRef.current
    if (!controller || controller.signal.aborted || moreRef.current || state.status !== 'ready' || !state.cursor) return
    moreRef.current = controller
    setMoreStatus('loading')
    try {
      const page = await getPostComments(post.id, controller.signal, state.cursor)
      if (controller.signal.aborted) return
      setState(current => {
        if (current.status !== 'ready') return current
        const seen = new Set(current.items.map(item => item.id))
        return { status: 'ready', items: [...current.items, ...page.items.filter(item => !seen.has(item.id))], cursor: page.nextCursor }
      })
      setMoreStatus('idle')
    } catch {
      if (!controller.signal.aborted) setMoreStatus('error')
    } finally {
      if (moreRef.current === controller) moreRef.current = null
    }
  }

  function retry() {
    setState({ status: 'loading' })
    setAttempt(current => current + 1)
  }

  function changeDraft(value: string) {
    requestId.current = null
    setDraft(value)
    setSendStatus('idle')
  }

  async function send(replyToId?: string): Promise<boolean> {
    if (state.status !== 'ready' || !draft.trim() || pending.current) return false
    const request = begin()
    pending.current = true
    setSendStatus('sending')
    try {
      const id = requestId.current ??= newRequestId()
      const { comment, commentCount } = await createPostComment(post.id, id, draft.trim(), replyToId, request.signal)
      if (!request.isCurrent() || !request.userId) return false
      patchPostSnapshot(post, { commentCount }, request.userId)
      setLocalCount({ source: post, count: commentCount })
      if (replyToId) {
        setAttempt(current => current + 1)
      } else {
        setState(current => current.status === 'ready'
          ? { ...current, items: [comment, ...current.items.filter(item => item.id !== comment.id)] }
          : current)
      }
      changeDraft('')
      return true
    } catch (error) {
      if (request.isCurrent()) setSendStatus(writeFailure(error))
      return false
    } finally {
      if (request.isCurrent()) pending.current = false
      request.finish()
    }
  }

  return {
    post, state: loadedAccess === access ? state : { status: 'loading' } as const,
    draft, changeDraft, sendStatus, send, retry, loadMore, moreStatus,
    commentCount: localCount?.source === post ? localCount.count : post.commentCount,
  }
}
