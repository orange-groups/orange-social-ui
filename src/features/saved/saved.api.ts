import { apiRequest } from '../../lib/api-client'
import type { PersonalPost } from '../posts/api/posts.api'
export type SavedItem = { postId: string; savedAt: string; available: boolean; post: PersonalPost | null }
export function listSaved(query: string, signal: AbortSignal, cursor?: string) {
  const params = new URLSearchParams()
  if (query) params.set('q', query)
  if (cursor) params.set('cursor', cursor)
  return apiRequest<{ items: SavedItem[]; nextCursor: string | null }>(`/saved?${params}`, { signal })
}
export function getSaved(postId: string, signal: AbortSignal) {
  return apiRequest<{ postId: string; saved: boolean }>(`/saved/${encodeURIComponent(postId)}`, { signal })
}
export function setSaved(postId: string, saved: boolean, signal: AbortSignal) {
  return apiRequest<{ postId: string; saved: boolean }>(`/saved/${encodeURIComponent(postId)}`, { method: saved ? 'PUT' : 'DELETE', signal })
}
