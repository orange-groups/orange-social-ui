import { apiRequest } from '../../../lib/api-client'

export type PersonalPost = {
  id: string
  author: { id: string; fullName: string; avatarUrl: string | null }
  content: string | null
  media: { id: string; type: 'image' | 'video'; url: string }[]
  privacy: 'public' | 'friends' | 'only_me'
  revision: number
  updatedAt: string
  permissions: { canEdit: boolean; canDelete: boolean }
  createdAt: string
  reactionCount: number
  currentUserReaction: 'like' | 'love' | null
  commentCount: number
}

type PostsPage = { items: PersonalPost[]; nextCursor: string | null }

export function getPost(postId: string, signal: AbortSignal, audience: 'guest' | 'member' = 'member') {
  const path = audience === 'guest' ? '/public/posts' : '/posts'
  return apiRequest<PersonalPost>(`${path}/${encodeURIComponent(postId)}`, { signal })
}

export async function lookupPosts(ids: string[], signal: AbortSignal, friendsOnly = false) {
  const unique = [...new Set(ids)]
  const visible: PersonalPost[] = []
  for (let offset = 0; offset < unique.length; offset += 50) {
    const batch = await apiRequest<PersonalPost[]>('/posts/lookup', {
      method: 'POST', body: JSON.stringify({ ids: unique.slice(offset, offset + 50), friendsOnly: friendsOnly || undefined }), signal,
    })
    visible.push(...batch)
  }
  return visible
}

export function getProfilePosts(signal: AbortSignal, cursor?: string, authorId?: string) {
  return getPostPage(authorId ? '/posts' : '/posts/me', signal, cursor, authorId)
}

export function getPublicPosts(signal: AbortSignal, cursor?: string, authorId?: string) {
  return getPostPage('/public/posts', signal, cursor, authorId)
}

function getPostPage(path: string, signal: AbortSignal, cursor?: string, authorId?: string) {
  const query = new URLSearchParams()
  if (authorId) query.set('authorId', authorId)
  if (cursor) query.set('cursor', cursor)
  return apiRequest<PostsPage>(query.size ? `${path}?${query}` : path, { signal })
}

export function createPost(content: string, files: File[], privacy: PersonalPost['privacy'] = 'public', signal?: AbortSignal) {
  const body = new FormData()
  if (content) body.append('content', content)
  body.append('privacy', privacy)
  for (const file of files) body.append('files', file)
  return apiRequest<PersonalPost>('/posts', { method: 'POST', body, signal })
}

export type PostPatch = { revision: number; content?: string; privacy?: PersonalPost['privacy']; mediaIds?: string[]; assetIds?: string[]; mediaOrder?: string[] }

export function updatePost(postId: string, patch: PostPatch, signal?: AbortSignal) {
  return apiRequest<PersonalPost>(`/posts/${encodeURIComponent(postId)}`, { method: 'PATCH', body: JSON.stringify(patch), signal })
}

export function deletePost(postId: string, signal?: AbortSignal) {
  return apiRequest<{ id: string; deleted: true }>(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE', signal })
}

export function createManagedPost(content: string, privacy: PersonalPost['privacy'], assetIds: string[], requestId: string, signal: AbortSignal) {
  return apiRequest<PersonalPost>('/posts', { method: 'POST', body: JSON.stringify({ content, privacy, assetIds, requestId }), signal })
}
