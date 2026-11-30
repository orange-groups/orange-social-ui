import { ApiError, apiRequest } from '../../lib/api-client'

export type MediaAsset = { id: string; type: 'image' | 'video'; bytes: number; status: string }
type MediaPurpose = 'post' | 'story' | 'avatar' | 'cover'
type PreparedUpload = { asset: MediaAsset } | { assetId: string; uploadUrl: string; fields: Record<string, string> }

// Only upload outcomes are retained, never signed fields. Weak keys release discarded files.
const outcomes = new WeakMap<File, Map<string, { assetId: string; uploaded: boolean }>>()

function providerUrl(value: string, type: MediaAsset['type']): string {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.hostname !== 'api.cloudinary.com' || url.port
    || url.username || url.password || url.search || url.hash
    || !new RegExp(`^/v1_1/[a-zA-Z0-9_-]+/${type}/upload$`).test(url.pathname)) {
    throw new ApiError('Invalid upload destination', 400)
  }
  return url.href
}

export async function uploadAsset(file: File, purpose: MediaPurpose, requestId: string, signal: AbortSignal): Promise<MediaAsset> {
  signal.throwIfAborted()
  const type = file.type.startsWith('image/') ? 'image' : 'video'
  const prepared = await apiRequest<PreparedUpload>('/media/assets/prepare', {
    method: 'POST', body: JSON.stringify({ requestId, purpose, type, bytes: file.size }), signal,
  })
  signal.throwIfAborted()
  if ('asset' in prepared) return prepared.asset

  const url = providerUrl(prepared.uploadUrl, type)
  const key = `${purpose}:${requestId}`
  let fileOutcomes = outcomes.get(file)
  if (!fileOutcomes) { fileOutcomes = new Map(); outcomes.set(file, fileOutcomes) }
  let outcome = fileOutcomes.get(key)
  if (!outcome || outcome.assetId !== prepared.assetId) {
    outcome = { assetId: prepared.assetId, uploaded: false }
    fileOutcomes.set(key, outcome)
  }
  if (!outcome.uploaded) {
    const body = new FormData()
    for (const [name, value] of Object.entries(prepared.fields)) body.append(name, value)
    body.set('file', file)
    try {
      // Do not use apiRequest: provider requests must never receive app credentials.
      const response = await fetch(url, { method: 'POST', body, signal, credentials: 'omit', redirect: 'error' })
      outcome.uploaded = response.ok
    } catch {
      // A lost response may still mean the upload succeeded. The server resolves it.
      signal.throwIfAborted()
    }
  }
  signal.throwIfAborted()
  const asset = await apiRequest<MediaAsset>(`/media/assets/${encodeURIComponent(prepared.assetId)}/complete`, {
    method: 'POST', body: JSON.stringify({}), signal,
  })
  signal.throwIfAborted()
  return asset
}

export function cancelAsset(id: string, signal: AbortSignal) {
  return apiRequest<{ id: string; cancelled: true }>(`/media/assets/${encodeURIComponent(id)}`, { method: 'DELETE', signal })
}
