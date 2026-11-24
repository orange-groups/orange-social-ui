import { apiRequest } from '../../../lib/api-client'
import type { PersonalPost } from '../../posts'

type FeedPage = { items: PersonalPost[]; nextCursor: string | null; hasMore: boolean }

export function getFriendsFeed(signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<FeedPage>(`/feed${query}`, { signal })
}
