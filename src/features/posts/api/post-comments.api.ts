import { apiRequest } from '../../../lib/api-client'

export type PostComment = {
  id: string
  author: { id: string; fullName: string; avatarUrl: string | null }
  content: string
  createdAt: string
}

type CommentsPage = { items: PostComment[]; nextCursor: string | null }

export function getPostComments(postId: string, signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<CommentsPage>(`/posts/${encodeURIComponent(postId)}/comments${query}`, { signal })
}

export function createPostComment(postId: string, requestId: string, content: string) {
  return apiRequest<{ comment: PostComment; commentCount: number }>(`/posts/${encodeURIComponent(postId)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ requestId, content }),
  })
}
