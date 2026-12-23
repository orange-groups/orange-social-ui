import { apiRequest } from '../../../lib/api-client'
import type { PersonalPost } from '../../posts'

type FeedPage = { items: PersonalPost[]; nextCursor: string | null; hasMore: boolean }

export function getFriendsFeed(signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<FeedPage>(`/feed${query}`, { signal })
}

export function getFollowingFeed(signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<FeedPage>(`/feed/following${query}`, { signal })
}

export type RankedFeedPage = FeedPage & { mode: 'ranked' | 'fallback'; expiresAt: string; sessionId: string }
export function getRecommendedFeed(signal: AbortSignal, cursor?: string) {
  return apiRequest<RankedFeedPage>(`/feed/recommended${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function checkRecommendations(sessionId: string, signal: AbortSignal) {
  return apiRequest<{ hasNewPosts: boolean }>(`/feed/recommended/${encodeURIComponent(sessionId)}/updates`, { signal })
}
export function hideRecommendation(postId: string, hidden: boolean, signal: AbortSignal) {
  return apiRequest<{ postId: string; hidden: boolean }>(`/feed/hidden/${encodeURIComponent(postId)}`, { method: hidden ? 'PUT' : 'DELETE', signal })
}
