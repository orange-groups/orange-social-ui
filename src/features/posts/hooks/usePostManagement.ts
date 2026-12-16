import { useRef, useState } from 'react'
import { deletePost, updatePost, type PersonalPost } from '../api/posts.api'
import { useSavedPosts } from '../saved-posts-context'

export function usePostManagement(post: PersonalPost, onChange: (id: string, post: PersonalPost | null) => void) {
  const { forgetSaved } = useSavedPosts()
  const [content, setContent] = useState(post.content ?? '')
  const [privacy, setPrivacy] = useState(post.privacy)
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle')
  const pending = useRef(false)
  const trimmed = content.trim()
  const changedText = trimmed !== (post.content ?? '')
  const changedAudience = privacy !== post.privacy
  const canSave = Boolean(trimmed || post.media.length) && (changedText || changedAudience)

  async function submit(action: 'edit' | 'delete') {
    if (pending.current || (action === 'edit' && !canSave)) return
    pending.current = true
    setStatus('pending')
    try {
      let updated: PersonalPost | null = null
      if (action === 'delete') await deletePost(post.id)
      else updated = await updatePost(post.id, {
        content: changedText ? trimmed : undefined,
        privacy: changedAudience ? privacy : undefined,
      })
      if (!updated) forgetSaved([post.id])
      onChange(post.id, updated)
      return true
    } catch {
      setStatus('error')
      return false
    } finally {
      pending.current = false
    }
  }

  return { content, setContent, privacy, setPrivacy, status, submit, canSave }
}
