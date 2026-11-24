import { apiRequest } from '../../../lib/api-client'

export type PersonalPost = {
  id: string
  author: { id: string; fullName: string; avatarUrl: string | null }
  content: string | null
  media: { id: string; type: 'image' | 'video'; url: string }[]
  privacy: 'public' | 'friends' | 'only_me'
  createdAt: string
  reactionCount: number
  currentUserReaction: 'like' | 'love' | null
  commentCount: number
}

type PostsPage = { items: PersonalPost[]; nextCursor: string | null }

export function getPost(postId: string, signal: AbortSignal) {
  return apiRequest<PersonalPost>(`/posts/${encodeURIComponent(postId)}`, { signal })
}

export function getProfilePosts(signal: AbortSignal, cursor?: string, authorId?: string) {
  const query = new URLSearchParams()
  if (authorId) query.set('authorId', authorId)
  if (cursor) query.set('cursor', cursor)
  const path = authorId ? '/posts' : '/posts/me'
  return apiRequest<PostsPage>(query.size ? `${path}?${query}` : path, { signal })
}

export function createPost(content: string, files: File[]) {
  const body = new FormData()
  if (content) body.append('content', content)
  for (const file of files) body.append('files', file)
  return apiRequest<PersonalPost>('/posts', { method: 'POST', body })
}
