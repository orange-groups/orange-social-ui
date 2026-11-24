import { useRef, useState } from 'react'
import { setPostLove } from '../api/post-reactions.api'
import type { PostReactionState } from '../api/post-reactions.api'
import type { PersonalPost } from '../api/posts.api'

export function usePostReaction(post: PersonalPost) {
  const [local, setLocal] = useState<{ source: PersonalPost; result: PostReactionState }>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const pending = useRef(false)
  const current = local?.source === post ? local.result : post
  const isLoved = current.currentUserReaction === 'love'

  async function toggleLove() {
    if (pending.current) return
    pending.current = true
    setStatus('saving')
    try {
      const result = await setPostLove(post.id, !isLoved)
      setLocal({ source: post, result })
      setStatus('idle')
    } catch {
      setStatus('error')
    } finally {
      pending.current = false
    }
  }

  return { isLoved, reactionCount: current.reactionCount, status, toggleLove }
}
