import { apiRequest } from '../../../lib/api-client'

export type PersonalPost = {
  id: string
  author: { id: string; fullName: string; avatarUrl: string | null }
  content: string | null
  media: { id: string; type: 'image' | 'video'; url: string }[]
  privacy: 'public' | 'friends' | 'only_me'
  createdAt: string
  updatedAt: string
  permissions: { canEdit: boolean; canDelete: boolean }
  reactionCount: number
  currentUserReaction: 'like' | 'love' | null
  commentCount: number
}

type PostsPage = { items: PersonalPost[]; nextCursor: string | null }

export function getPost(postId: string, signal: AbortSignal) {
  return apiRequest<PersonalPost>(`/posts/${encodeURIComponent(postId)}`, { signal })
}

export async function lookupPosts(ids: readonly string[], signal: AbortSignal) {
  const posts: PersonalPost[] = []
  const batchSize = 50
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    const batch = await apiRequest<PersonalPost[]>('/posts/lookup', {
      method: 'POST', signal, body: JSON.stringify({ ids: ids.slice(offset, offset + batchSize) }),
    })
    posts.push(...batch)
  }
  return posts
}

export function getProfilePosts(signal: AbortSignal, cursor?: string, authorId?: string) {
  const query = new URLSearchParams()
  if (authorId) query.set('authorId', authorId)
  if (cursor) query.set('cursor', cursor)
  const path = authorId ? '/posts' : '/posts/me'
  return apiRequest<PostsPage>(query.size ? `${path}?${query}` : path, { signal })
}

export function createPost(content: string, files: File[], privacy: PersonalPost['privacy']) {
  const body = new FormData()
  body.append('privacy', privacy)
  if (content) body.append('content', content)
  for (const file of files) body.append('files', file)
  return apiRequest<PersonalPost>('/posts', { method: 'POST', body })
}

export function updatePost(id: string, changes: { content?: string; privacy?: PersonalPost['privacy'] }) {
  return apiRequest<PersonalPost>(`/posts/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(changes),
  })
}

export function deletePost(id: string) {
  return apiRequest<{ id: string; deleted: true }>(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
