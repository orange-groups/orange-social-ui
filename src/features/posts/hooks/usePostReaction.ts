import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { patchPostSnapshot } from '../post-state'
import { useRef, useState } from 'react'
import { setPostLove } from '../api/post-reactions.api'
import type { PostReactionState } from '../api/post-reactions.api'
import type { PersonalPost } from '../api/posts.api'

export function usePostReaction(post: PersonalPost) {
  const [local, setLocal] = useState<{ source: PersonalPost; result: PostReactionState }>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const pending = useRef(false)
  const begin = useAccountRequest()
  const current = local?.source === post ? local.result : post
  const isLoved = current.currentUserReaction === 'love'

  async function toggleLove() {
    if (pending.current) return
    const request = begin()
    pending.current = true
    setStatus('saving')
    try {
      const result = await setPostLove(post.id, !isLoved, request.signal)
      if (!request.isCurrent() || !request.userId) return
      patchPostSnapshot(post, { reactionCount: result.reactionCount, currentUserReaction: result.currentUserReaction }, request.userId)
      setLocal({ source: post, result })
      setStatus('idle')
    } catch {
      if (request.isCurrent()) setStatus('error')
    } finally {
      if (request.isCurrent()) pending.current = false
      request.finish()
    }
  }

  return { isLoved, reactionCount: current.reactionCount, status, toggleLove }
}
