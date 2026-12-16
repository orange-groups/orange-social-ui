import { useRef, useState } from 'react'
import { setPostReaction } from '../api/post-reactions.api'
import type { PostReactionState } from '../api/post-reactions.api'
import type { PersonalPost } from '../api/posts.api'

export function usePostReaction(post: PersonalPost) {
  const [local, setLocal] = useState<{ source: PersonalPost; result: PostReactionState }>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const pending = useRef(false)
  const current = local?.source === post ? local.result : post
  async function react(type: NonNullable<PersonalPost['currentUserReaction']>) {
    if (pending.current) return
    pending.current = true
    setStatus('saving')
    try {
      const result = await setPostReaction(post.id, current.currentUserReaction === type ? null : type)
      setLocal({ source: post, result })
      setStatus('idle')
    } catch {
      setStatus('error')
    } finally {
      pending.current = false
    }
  }

  return { reaction: current.currentUserReaction, reactionCount: current.reactionCount, status, react }
}
