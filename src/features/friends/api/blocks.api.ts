import type { ResourcePage } from '../../../hooks/usePagedResource'
import { apiRequest } from '../../../lib/api-client'
import type { UserSummary } from './friends-list.api'

export function setBlocked(userId: string, blocked: boolean, signal: AbortSignal) {
  return apiRequest<{ userId: string; blocked: boolean }>(`/blocks/${encodeURIComponent(userId)}`, {
    method: blocked ? 'PUT' : 'DELETE', signal,
  })
}

export function getBlockedUsers(signal: AbortSignal, cursor?: string) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : ''
  return apiRequest<ResourcePage<UserSummary>>(`/blocks${query}`, { signal })
}
