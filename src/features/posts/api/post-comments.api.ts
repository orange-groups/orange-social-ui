import { apiRequest } from '../../../lib/api-client'

export type PostComment = {
  id: string
  author: { id: string; fullName: string; avatarUrl: string | null }
  content: string
  createdAt: string
  updatedAt: string
  deleted: boolean
  parentId: string | null
  replyCount: number
}

type CommentsPage = { items: PostComment[]; nextCursor: string | null; commentCount: number }

function commentsPath(postId: string) {
  return `/posts/${encodeURIComponent(postId)}/comments`
}

export function getPostComments(postId: string, signal: AbortSignal, cursor?: string, parentId?: string) {
  const query = new URLSearchParams()
  if (cursor) query.set('cursor', cursor)
  if (parentId) query.set('parentId', parentId)
  return apiRequest<CommentsPage>(`${commentsPath(postId)}${query.size ? `?${query}` : ''}`, { signal })
}

export function createPostComment(postId: string, requestId: string, content: string, parentId?: string) {
  return apiRequest<{ comment: PostComment; commentCount: number }>(commentsPath(postId), {
    method: 'POST',
    body: JSON.stringify({ requestId, content, parentId }),
  })
}

export function editPostComment(postId: string, id: string, content: string) {
  return apiRequest<Pick<PostComment, 'id' | 'content' | 'updatedAt'>>(`${commentsPath(postId)}/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify({ content }),
  })
}

export function deletePostComment(postId: string, id: string) {
  return apiRequest<{ id: string; commentCount: number; replyCount: number }>(`${commentsPath(postId)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
