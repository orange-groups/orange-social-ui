import { apiRequest } from '../../lib/api-client'
import type { ResourcePage } from '../../hooks/usePagedResource'
import type { ChatUser } from '../chat/chat.api'
export type Story = { id: string; author: ChatUser; caption: string | null; audience: 'friends' | 'only_me'; createdAt: string; expiresAt: string; mediaUrl: string; viewed: boolean }
export function stories(signal: AbortSignal, cursor?: string) {
  return apiRequest<ResourcePage<Story>>(`/stories${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function story(id: string, signal: AbortSignal) { return apiRequest<Story>(`/stories/${encodeURIComponent(id)}`, { signal }) }
export function createStory(assetId: string, caption: string, audience: Story['audience'], requestId: string, signal: AbortSignal) {
  return apiRequest<Story>('/stories', { method: 'POST', body: JSON.stringify({ assetId, caption, audience, requestId }), signal })
}
export function viewStory(id: string, signal: AbortSignal) { return apiRequest<{ viewed: true }>(`/stories/${encodeURIComponent(id)}/views`, { method: 'POST', body: JSON.stringify({ displayed: true }), signal }) }
export function storyViewers(id: string, signal: AbortSignal, cursor?: string) {
  return apiRequest<ResourcePage<ChatUser & { viewedAt: string }> & { total: number }>(`/stories/${encodeURIComponent(id)}/views${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function deleteStory(id: string, signal: AbortSignal) { return apiRequest<{ id: string; deleted: true }>(`/stories/${encodeURIComponent(id)}`, { method: 'DELETE', signal }) }
