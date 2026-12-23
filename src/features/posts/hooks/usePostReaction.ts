import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { writeFailure, type WriteFailure } from '../../../lib/api-client'
import { patchPostSnapshot } from '../post-state'
import { useRef, useState } from 'react'
import { setPostReaction } from '../api/post-reactions.api'
import type { PostReactionState } from '../api/post-reactions.api'
import type { PersonalPost } from '../api/posts.api'

export function usePostReaction(post: PersonalPost) {
  const [local, setLocal] = useState<{ source: PersonalPost; result: PostReactionState }>()
  const [status, setStatus] = useState<'idle' | 'saving' | WriteFailure>('idle')
  const pending = useRef(false)
  const begin = useAccountRequest()
  const current = local?.source === post ? local.result : post
  const reaction = current.currentUserReaction

  async function react(type: NonNullable<PersonalPost['currentUserReaction']>) {
    if (pending.current) return
    const request = begin()
    pending.current = true
    setStatus('saving')
    try {
      const result = await setPostReaction(post.id, reaction === type ? null : type, request.signal)
      if (!request.isCurrent() || !request.userId) return
      patchPostSnapshot(post, { reactionCount: result.reactionCount, currentUserReaction: result.currentUserReaction }, request.userId)
      setLocal({ source: post, result })
      setStatus('idle')
    } catch (error) {
      if (request.isCurrent()) setStatus(writeFailure(error))
    } finally {
      if (request.isCurrent()) pending.current = false
      request.finish()
    }
  }

  return { reaction, reactionCount: current.reactionCount, status, react }
}
