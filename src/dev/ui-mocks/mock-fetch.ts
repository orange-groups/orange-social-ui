import type { AuthUser } from '../../features/auth/auth.types'
import type { PostComment } from '../../features/posts/api/post-comments.api'
import type { PersonalPost, PostReaction } from '../../features/posts/api/posts.api'
import type { PersonalProfile } from '../../features/social/api/personal-profile.api'

export const MOCK_USER: AuthUser = {
  id: 'mock-user-me',
  username: 'minhanh',
  email: 'minh.anh@orange.local',
  fullName: 'Minh Anh',
  avatarUrl: '/images/minh.webp',
  isEmailVerified: true,
  createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
}

const AUTHORS = {
  me: { id: MOCK_USER.id, fullName: MOCK_USER.fullName, avatarUrl: MOCK_USER.avatarUrl ?? null },
  linh: { id: 'mock-user-linh', fullName: 'Linh Trang', avatarUrl: '/images/linh.webp' },
  khoa: { id: 'mock-user-khoa', fullName: 'Khoa Nguyễn', avatarUrl: '/images/khoa.webp' },
  an: { id: 'mock-user-an', fullName: 'Bảo An', avatarUrl: '/images/an.webp' },
}

const now = Date.now()
const isoAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString()

export const MOCK_POST_IDS = {
  recommendedMedia: 'mock-post-media',
  ownTextOnly: 'mock-post-text',
  detailDisabledZoom: 'mock-post-detail',
} as const

export type PostMockStore = {
  posts: Map<string, PersonalPost>
  comments: Map<string, PostComment[]>
  saved: Set<string>
  profile: PersonalProfile
  nextId: number
}

export function createPostMockStore(): PostMockStore {
  const posts = new Map<string, PersonalPost>([
    [MOCK_POST_IDS.recommendedMedia, {
      id: MOCK_POST_IDS.recommendedMedia,
      author: AUTHORS.linh,
      content: 'Cuối tuần rủ nhau đi săn hoàng hôn ngoài hồ rồi leo đồi sáng sớm. Bốn tấm này chụp bằng điện thoại mà màu cam lên thích ghê! Nhấn vào chữ hoặc ảnh để mở Zoom Modal, di chuột hoặc nhấn giữ nút cảm xúc để chọn 1 trong 6 reaction nhé.',
      media: [
        { id: 'mock-m1', type: 'image', url: '/images/sunset.webp' },
        { id: 'mock-m2', type: 'image', url: '/images/lake.webp' },
        { id: 'mock-m3', type: 'image', url: '/images/hike.webp' },
        { id: 'mock-m4', type: 'image', url: '/images/friends.webp' },
      ],
      privacy: 'public',
      revision: 1,
      createdAt: isoAgo(185),
      updatedAt: isoAgo(185),
      permissions: { canEdit: false, canDelete: false },
      reactionCount: 18,
      currentUserReaction: null,
      commentCount: 4,
    }],
    [MOCK_POST_IDS.ownTextOnly, {
      id: MOCK_POST_IDS.ownTextOnly,
      author: AUTHORS.me,
      content: 'Bài viết chỉ có chữ của chính bạn để test: menu 3 chấm (Chỉnh sửa / Xóa), Zoom Modal không có cột media, và khung bình luận mở sẵn với menu ẩn / sửa / xóa.',
      media: [],
      privacy: 'friends',
      revision: 2,
      createdAt: isoAgo(95),
      updatedAt: isoAgo(40),
      permissions: { canEdit: true, canDelete: true },
      reactionCount: 5,
      currentUserReaction: 'love',
      commentCount: 2,
    }],
    [MOCK_POST_IDS.detailDisabledZoom, {
      id: MOCK_POST_IDS.detailDisabledZoom,
      author: AUTHORS.khoa,
      content: 'Trạng thái trang chi tiết bài viết (disableZoom=true): bấm vào chữ hay ảnh sẽ không mở thêm modal zoom, cảm xúc mặc định đang chọn là Haha.',
      media: [
        { id: 'mock-m5', type: 'image', url: '/images/lake.webp' },
      ],
      privacy: 'public',
      revision: 1,
      createdAt: isoAgo(320),
      updatedAt: isoAgo(320),
      permissions: { canEdit: false, canDelete: false },
      reactionCount: 9,
      currentUserReaction: 'haha',
      commentCount: 1,
    }],
  ])

  const comments = new Map<string, PostComment[]>([
    [MOCK_POST_IDS.recommendedMedia, [
      {
        id: 'mock-c1',
        author: AUTHORS.khoa,
        content: 'Tấm hoàng hôn ngoài hồ đẹp quá, góc máy chuẩn luôn!',
        createdAt: isoAgo(120),
        updatedAt: isoAgo(120),
        revision: 1,
        parentId: null,
        replyToId: null,
        replyTo: null,
        deleted: false,
        replyCount: 2,
        permissions: { canEdit: false, canDelete: false },
      },
      {
        id: 'mock-c1-r1',
        author: AUTHORS.linh,
        content: 'Cảm ơn Khoa nha, may đúng hôm trời quang.',
        createdAt: isoAgo(110),
        updatedAt: isoAgo(110),
        revision: 1,
        parentId: 'mock-c1',
        replyToId: 'mock-c1',
        replyTo: AUTHORS.khoa,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: false, canDelete: false },
      },
      {
        id: 'mock-c1-r2',
        author: AUTHORS.me,
        content: 'Lần sau cho mình đi ké với nhé!',
        createdAt: isoAgo(90),
        updatedAt: isoAgo(90),
        revision: 1,
        parentId: 'mock-c1',
        replyToId: 'mock-c1-r1',
        replyTo: AUTHORS.linh,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: true, canDelete: true },
      },
      {
        id: 'mock-c2',
        author: AUTHORS.an,
        content: 'Mở menu 3 chấm bên cạnh bình luận này để thử tính năng Ẩn & Hoàn tác nha.',
        createdAt: isoAgo(65),
        updatedAt: isoAgo(65),
        revision: 1,
        parentId: null,
        replyToId: null,
        replyTo: null,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: false, canDelete: false },
      },
    ]],
    [MOCK_POST_IDS.ownTextOnly, [
      {
        id: 'mock-c3',
        author: AUTHORS.me,
        content: 'Đây là bình luận của bạn — menu 3 chấm có đủ Ẩn, Chỉnh sửa và Xóa.',
        createdAt: isoAgo(30),
        updatedAt: isoAgo(25),
        revision: 2,
        parentId: null,
        replyToId: null,
        replyTo: null,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: true, canDelete: true },
      },
      {
        id: 'mock-c4',
        author: AUTHORS.linh,
        content: 'Màu cam nhẹ nhìn dịu mắt thật, dark mode cũng rất ổn.',
        createdAt: isoAgo(18),
        updatedAt: isoAgo(18),
        revision: 1,
        parentId: null,
        replyToId: null,
        replyTo: null,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: false, canDelete: false },
      },
    ]],
    [MOCK_POST_IDS.detailDisabledZoom, [
      {
        id: 'mock-c5',
        author: AUTHORS.an,
        content: 'Trang chi tiết không mở chồng thêm modal zoom.',
        createdAt: isoAgo(200),
        updatedAt: isoAgo(200),
        revision: 1,
        parentId: null,
        replyToId: null,
        replyTo: null,
        deleted: false,
        replyCount: 0,
        permissions: { canEdit: false, canDelete: false },
      },
    ]],
  ])

  return {
    posts,
    comments,
    saved: new Set([MOCK_POST_IDS.ownTextOnly]),
    profile: {
      id: MOCK_USER.id,
      username: MOCK_USER.username,
      fullName: MOCK_USER.fullName,
      bio: 'Yêu ánh nắng buổi sớm, cà phê rang mộc và những chuyến đi ngắn cuối tuần.',
      dateOfBirth: '1999-08-15',
      coverUrl: '/images/sunset.webp',
      isFollowing: false,
      followerCount: 128,
      followingCount: 64,
    },
    nextId: 100,
  }
}

function ok(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function fail(code: string, message: string, status = 404) {
  return new Response(JSON.stringify({ success: false, error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function readJsonBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body || typeof init.body !== 'string') return {}
  try { return JSON.parse(init.body) as Record<string, unknown> } catch { return {} }
}

function recountComments(list: PostComment[]): number {
  return list.filter(item => !item.deleted).length
}

export function installPostMockFetch(store: PostMockStore): () => void {
  const originalFetch = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(rawUrl, window.location.origin)
    const path = url.pathname
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()

    // Reaction PUT / DELETE
    const reactionMatch = path.match(/^\/posts\/([^/]+)\/reaction$/)
    if (reactionMatch) {
      const postId = decodeURIComponent(reactionMatch[1])
      const post = store.posts.get(postId)
      if (!post) return fail('NOT_FOUND', 'Post not found')
      const prev = post.currentUserReaction
      let next: PostReaction | null = null
      if (method === 'PUT') {
        const body = await readJsonBody(init)
        next = (body.type as PostReaction | undefined) ?? null
      }
      const delta = prev === next ? 0 : prev && !next ? -1 : !prev && next ? 1 : 0
      post.currentUserReaction = next
      post.reactionCount = Math.max(0, post.reactionCount + delta)
      return ok({ postId, reactionCount: post.reactionCount, currentUserReaction: next })
    }

    // Replies GET /posts/:postId/comments/:rootId/replies
    const repliesMatch = path.match(/^\/posts\/([^/]+)\/comments\/([^/]+)\/replies$/)
    if (repliesMatch && method === 'GET') {
      const postId = decodeURIComponent(repliesMatch[1])
      const rootId = decodeURIComponent(repliesMatch[2])
      const list = store.comments.get(postId) ?? []
      return ok({ items: list.filter(item => item.parentId === rootId), nextCursor: null })
    }

    // Comment PATCH / DELETE /posts/:postId/comments/:commentId
    const commentMatch = path.match(/^\/posts\/([^/]+)\/comments\/([^/]+)$/)
    if (commentMatch) {
      const postId = decodeURIComponent(commentMatch[1])
      const commentId = decodeURIComponent(commentMatch[2])
      const post = store.posts.get(postId)
      const list = store.comments.get(postId)
      const target = list?.find(item => item.id === commentId)
      if (!post || !list || !target) return fail('NOT_FOUND', 'Comment not found')

      if (method === 'PATCH') {
        const body = await readJsonBody(init)
        target.content = typeof body.content === 'string' ? body.content : target.content
        target.revision += 1
        target.updatedAt = new Date().toISOString()
        const commentCount = recountComments(list)
        post.commentCount = commentCount
        return ok({ comment: { ...target }, commentCount })
      }
      if (method === 'DELETE') {
        target.deleted = true
        target.content = null
        target.updatedAt = new Date().toISOString()
        if (target.parentId) {
          const parent = list.find(item => item.id === target.parentId)
          if (parent) parent.replyCount = Math.max(0, parent.replyCount - 1)
        }
        const commentCount = recountComments(list)
        post.commentCount = commentCount
        return ok({ id: target.id, deleted: true, commentCount })
      }
    }

    // Comments GET / POST /posts/:postId/comments
    const commentsMatch = path.match(/^\/posts\/([^/]+)\/comments$/)
    if (commentsMatch) {
      const postId = decodeURIComponent(commentsMatch[1])
      const post = store.posts.get(postId)
      if (!post) return fail('NOT_FOUND', 'Post not found')
      const list = store.comments.get(postId) ?? []
      store.comments.set(postId, list)

      if (method === 'GET') {
        return ok({ items: list.filter(item => item.parentId === null), nextCursor: null })
      }
      if (method === 'POST') {
        const body = await readJsonBody(init)
        const replyToId = typeof body.replyToId === 'string' ? body.replyToId : null
        const replyTarget = replyToId ? list.find(item => item.id === replyToId) : null
        const parentId = replyTarget ? (replyTarget.parentId ?? replyTarget.id) : null
        const timestamp = new Date().toISOString()
        const comment: PostComment = {
          id: `mock-c-${store.nextId++}`,
          author: AUTHORS.me,
          content: typeof body.content === 'string' ? body.content : '',
          createdAt: timestamp,
          updatedAt: timestamp,
          revision: 1,
          parentId,
          replyToId,
          replyTo: replyTarget?.author ?? null,
          deleted: false,
          replyCount: 0,
          permissions: { canEdit: true, canDelete: true },
        }
        if (parentId) {
          list.push(comment)
          const parent = list.find(item => item.id === parentId)
          if (parent) {
            parent.replyCount += 1
            parent.revision += 1
          }
        } else {
          list.unshift(comment)
        }
        const commentCount = recountComments(list)
        post.commentCount = commentCount
        return ok({ comment, commentCount }, 201)
      }
    }

    if (path === '/posts/me' && method === 'GET') {
      const items = [...store.posts.values()].filter(post => post.author.id === MOCK_USER.id)
      return ok({ items, nextCursor: null })
    }

    // Post GET / PATCH / DELETE /posts/:postId
    const postMatch = path.match(/^\/posts\/([^/]+)$/)
    if (postMatch) {
      const postId = decodeURIComponent(postMatch[1])
      const post = store.posts.get(postId)
      if (!post) return fail('NOT_FOUND', 'Post not found')
      if (method === 'GET') return ok({ ...post })
      if (method === 'PATCH') {
        const body = await readJsonBody(init)
        if (typeof body.content === 'string') post.content = body.content
        if (body.privacy === 'public' || body.privacy === 'friends' || body.privacy === 'only_me') {
          post.privacy = body.privacy
        }
        post.revision += 1
        post.updatedAt = new Date().toISOString()
        return ok({ ...post })
      }
      if (method === 'DELETE') {
        store.posts.delete(postId)
        return ok({ id: postId, deleted: true })
      }
    }

    // Saved GET /saved, GET/PUT/DELETE /saved/:postId
    if (path === '/saved' && method === 'GET') {
      const items = [...store.saved].map(postId => {
        const post = store.posts.get(postId) ?? null
        return { postId, savedAt: new Date().toISOString(), available: Boolean(post), post }
      })
      return ok({ items, nextCursor: null })
    }
    const savedMatch = path.match(/^\/saved\/([^/]+)$/)
    if (savedMatch) {
      const postId = decodeURIComponent(savedMatch[1])
      if (method === 'PUT') store.saved.add(postId)
      if (method === 'DELETE') store.saved.delete(postId)
      return ok({ postId, saved: store.saved.has(postId) })
    }

    // Profile GET/PATCH /profile/me
    if (path === '/profile/me') {
      if (method === 'GET') return ok({ ...store.profile })
      if (method === 'PATCH') {
        const body = await readJsonBody(init)
        if (typeof body.fullName === 'string' && body.fullName.trim()) {
          store.profile.fullName = body.fullName.trim()
        }
        if (body.bio === null || typeof body.bio === 'string') {
          store.profile.bio = body.bio ? body.bio.trim() : null
        }
        if (body.dateOfBirth === null || typeof body.dateOfBirth === 'string') {
          store.profile.dateOfBirth = body.dateOfBirth || null
        }
        return ok({ ...store.profile })
      }
    }
    if (path === '/profile/me/cover' && method === 'DELETE') {
      store.profile.coverUrl = null
      return ok({ coverUrl: null })
    }
    if (path === '/profile/me/avatar' && method === 'DELETE') {
      return ok({ avatarUrl: null })
    }
    if (path === '/auth/verify-email/request' && method === 'POST') {
      return ok({ status: 'sent', retryAfterSeconds: 45 })
    }
    if (path === '/auth/verify-email' && method === 'POST') {
      const body = await readJsonBody(init)
      const code = typeof body.code === 'string' ? body.code : ''
      if (!/^\d{6}$/.test(code) || code === '000000') {
        return fail('INVALID_CODE', 'Invalid code', 400)
      }
      return ok({ isEmailVerified: true })
    }
    if (path === '/auth/change-password' && method === 'POST') {
      return ok({ changed: true })
    }

    return originalFetch(input, init)
  }

  return () => {
    window.fetch = originalFetch
  }
}
