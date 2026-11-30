import { apiRequest } from '../../lib/api-client'
export type MediaAsset = { id: string; type: 'image' | 'video'; bytes: number; status: string }
export function uploadAsset(file: File, purpose: 'post' | 'story', requestId: string, signal: AbortSignal) {
  const body = new FormData()
  body.append('file', file); body.append('purpose', purpose); body.append('requestId', requestId)
  return apiRequest<MediaAsset>('/media/assets', { method: 'POST', body, signal })
}
export function cancelAsset(id: string, signal: AbortSignal) {
  return apiRequest<{ id: string; cancelled: true }>(`/media/assets/${encodeURIComponent(id)}`, { method: 'DELETE', signal })
}
