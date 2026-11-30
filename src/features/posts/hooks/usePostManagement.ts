import { useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { deletePost, getPost, updatePost } from '../api/posts.api'
import type { PersonalPost, PostPatch } from '../api/posts.api'
import { publishPost, removePostSnapshot } from '../post-state'

export function usePostManagement(post: PersonalPost) {
  const [editor, setEditor] = useState<PersonalPost>()
  const [latest, setLatest] = useState<PersonalPost>()
  const [status, setStatus] = useState<'idle' | 'loading' | 'saving' | 'error' | 'conflict'>('idle')
  const pending = useRef(false)
  const begin = useAccountRequest()
  async function open() {
    if (pending.current) return
    const request = begin()
    pending.current = true; setStatus('loading')
    try {
      const current = await getPost(post.id, request.signal)
      if (request.isCurrent()) { setEditor(current); setLatest(undefined); setStatus('idle') }
    } catch { if (request.isCurrent()) setStatus('error') }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  async function save(patch: PostPatch) {
    if (pending.current) return
    const request = begin()
    pending.current = true; setStatus('saving')
    try {
      const updated = await updatePost(post.id, patch, request.signal)
      if (!request.isCurrent()) return
      publishPost(updated, request.userId!); setEditor(undefined); setLatest(undefined); setStatus('idle')
    } catch (error) {
      if (!request.isCurrent()) return
      if (error instanceof ApiError && error.status === 409) {
        setStatus('conflict')
        try {
          const current = await getPost(post.id, request.signal)
          if (request.isCurrent()) setLatest(current)
        } catch { /* Keep the conflict draft if the current version cannot be reloaded. */ }
      } else setStatus('error')
    } finally { if (request.isCurrent()) { pending.current = false } request.finish() }
  }
  async function remove() {
    if (pending.current) return
    const request = begin()
    pending.current = true; setStatus('saving')
    try {
      await deletePost(post.id, request.signal)
      if (request.isCurrent()) { removePostSnapshot(post.id, request.userId!); setStatus('idle') }
    } catch { if (request.isCurrent()) setStatus('error') }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  return { editor, latest, status, open, save, remove, close: () => { if (!pending.current) { setEditor(undefined); setStatus('idle') } } }
}
