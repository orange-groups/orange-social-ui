import type { ResourcePage } from '../../../hooks/usePagedResource'
import { apiRequest } from '../../../lib/api-client'
import type { UserSummary } from './friends-list.api'

export type FollowSummary = { isFollowing: boolean; followerCount: number; followingCount: number }

export function setFollowing(userId: string, follow: boolean, signal: AbortSignal) {
  return apiRequest<FollowSummary>(`/follows/${encodeURIComponent(userId)}`, {
    method: follow ? 'PUT' : 'DELETE', signal,
  })
}

export function getFollowing(signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<ResourcePage<UserSummary>>(`/follows${query}`, { signal })
}
