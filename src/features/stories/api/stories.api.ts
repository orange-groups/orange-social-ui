import { apiBlobRequest, apiRequest } from '../../../lib/api-client'
import type { ResourcePage } from '../hooks/usePagedResource'

type StoryUser = { id: string; fullName: string; username: string; avatarUrl: string | null }
export type Story = {
  id: string
  author: StoryUser
  caption: string | null
  audience: 'friends' | 'only_me'
  createdAt: string
  expiresAt: string
  mediaUrl: string
  viewed: boolean
}

export function uploadImage(file: File, requestId: string, signal: AbortSignal) {
  const body = new FormData()
  body.append('file', file)
  body.append('purpose', 'story')
  body.append('requestId', requestId)
  return apiRequest<{ id: string }>('/media/assets', { method: 'POST', body, signal })
}

export function cancelUpload(assetId: string) {
  return apiRequest(`/media/assets/${encodeURIComponent(assetId)}`, { method: 'DELETE' })
}

export function storyImage(path: string, preview: boolean, signal: AbortSignal) {
  return apiBlobRequest(preview ? `${path}?preview=1` : path, signal)
}

export function stories(signal: AbortSignal, cursor?: string) {
  return apiRequest<ResourcePage<Story>>(`/stories${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function story(id: string, signal: AbortSignal) { return apiRequest<Story>(`/stories/${encodeURIComponent(id)}`, { signal }) }
export function createStory(assetId: string, caption: string, audience: Story['audience'], requestId: string, signal: AbortSignal) {
  return apiRequest<Story>('/stories', { method: 'POST', body: JSON.stringify({ assetId, caption, audience, requestId }), signal })
}
export function viewStory(id: string, signal: AbortSignal) { return apiRequest<{ viewed: true }>(`/stories/${encodeURIComponent(id)}/views`, { method: 'POST', body: JSON.stringify({ displayed: true }), signal }) }
export function storyViewers(id: string, signal: AbortSignal, cursor?: string) {
  return apiRequest<ResourcePage<StoryUser & { viewedAt: string }> & { total: number }>(`/stories/${encodeURIComponent(id)}/views${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function deleteStory(id: string, signal: AbortSignal) { return apiRequest<{ id: string; deleted: true }>(`/stories/${encodeURIComponent(id)}`, { method: 'DELETE', signal }) }
