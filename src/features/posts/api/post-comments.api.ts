import { apiRequest } from '../../../lib/api-client'
type Author = { id: string; fullName: string; avatarUrl: string | null }
export type PostComment = {
  id: string; author: Author | null; content: string | null; createdAt: string; updatedAt: string
  revision: number; parentId: string | null; replyToId: string | null; replyTo?: Author | null
  deleted: boolean; replyCount: number; permissions: { canEdit: boolean; canDelete: boolean }
}
type CommentsPage = { items: PostComment[]; nextCursor: string | null }
export function getPostComments(postId: string, signal: AbortSignal, cursor?: string, rootId?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<CommentsPage>(`/posts/${encodeURIComponent(postId)}/comments${rootId ? `/${encodeURIComponent(rootId)}/replies` : ''}${query}`, { signal })
}
export function createPostComment(postId: string, requestId: string, content: string, replyToId?: string, signal?: AbortSignal) {
  return apiRequest<{ comment: PostComment; commentCount: number }>(`/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: JSON.stringify({ requestId, content, replyToId }), signal })
}
export function updatePostComment(postId: string, id: string, revision: number, content: string, signal: AbortSignal) {
  return apiRequest<{ comment: PostComment; commentCount: number }>(`/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ revision, content }), signal })
}
export function deletePostComment(postId: string, id: string, signal: AbortSignal) {
  return apiRequest<{ id: string; deleted: true; commentCount: number }>(`/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(id)}`, { method: 'DELETE', signal })
}
