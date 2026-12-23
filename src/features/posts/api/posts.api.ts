import { apiRequest } from '../../../lib/api-client'

export type PostReaction = 'love' | 'like' | 'haha' | 'wow' | 'sad' | 'angry'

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
  currentUserReaction: PostReaction | null
  commentCount: number
}

type PostsPage = { items: PersonalPost[]; nextCursor: string | null }

export function getPost(postId: string, signal: AbortSignal, audience: 'guest' | 'member' = 'member') {
  const path = audience === 'guest' ? '/public/posts' : '/posts'
  return apiRequest<PersonalPost>(`${path}/${encodeURIComponent(postId)}`, { signal })
}

type PostCounters = Pick<PersonalPost, 'id' | 'revision' | 'commentCount' | 'reactionCount' | 'currentUserReaction'>
type PostChanges = { unchanged: PostCounters[]; updated: PersonalPost[] }
const CHECK_BATCH_SIZE = 50

/** The server omits inaccessible IDs and returns full content only for a different revision. */
export async function checkFeedPosts(posts: PersonalPost[], feed: 'public' | 'recommended' | 'friends' | 'following', signal: AbortSignal) {
  const path = feed === 'public' ? '/public/posts/changes' : '/posts/changes'
  const visible = new Map<string, PersonalPost>()
  for (let offset = 0; offset < posts.length; offset += CHECK_BATCH_SIZE) {
    const batch = posts.slice(offset, offset + CHECK_BATCH_SIZE)
    const items = batch.map(({ id, revision }) => ({ id, revision }))
    const { unchanged, updated } = await apiRequest<PostChanges>(path, {
      method: 'POST', body: JSON.stringify(feed === 'public' ? { items } : { items, feed }), signal,
    })
    const counters = new Map(unchanged.map(item => [item.id, item]))
    for (const post of batch) {
      const current = counters.get(post.id)
      if (!current || current.revision !== post.revision) continue
      const same = post.commentCount === current.commentCount && post.reactionCount === current.reactionCount
        && post.currentUserReaction === current.currentUserReaction
      visible.set(post.id, same ? post : { ...post, ...current })
    }
    for (const post of updated) visible.set(post.id, post)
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
