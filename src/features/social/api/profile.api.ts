import { apiRequest } from '../../../lib/api-client'
import type { FollowSummary, FriendRelationship } from '../../friends'
import { uploadAsset } from '../../media/media.api'

export type PublicProfile = FollowSummary & {
  id: string
  username: string
  fullName: string
  avatarUrl: string | null
  coverUrl: string | null
  bio: string | null
  friendCount: number
  relationship: FriendRelationship
  createdAt: string
}

export function getPublicProfile(userId: string, signal: AbortSignal, audience: 'guest' | 'member') {
  const path = audience === 'guest' ? '/public/profile' : '/profile'
  return apiRequest<PublicProfile>(`${path}/${encodeURIComponent(userId)}`, { signal })
}

// Reusing the same selected File retries the same reservation without persisting signatures.
const imageRequestIds = new WeakMap<File, Partial<Record<'avatar' | 'cover', string>>>()

async function uploadProfileImage(file: File, purpose: 'avatar' | 'cover', signal: AbortSignal) {
  let ids = imageRequestIds.get(file)
  if (!ids) { ids = {}; imageRequestIds.set(file, ids) }
  const requestId = ids[purpose] ??= crypto.randomUUID()
  const asset = await uploadAsset(file, purpose, requestId, signal)
  signal.throwIfAborted()
  return asset.id
}

export async function updateAvatar(file: File, signal: AbortSignal = new AbortController().signal) {
  const assetId = await uploadProfileImage(file, 'avatar', signal)
  return apiRequest<{ avatarUrl: string }>('/profile/me/avatar', { method: 'POST', body: JSON.stringify({ assetId }), signal })
}

export async function updateCover(file: File, signal: AbortSignal = new AbortController().signal) {
  const assetId = await uploadProfileImage(file, 'cover', signal)
  return apiRequest<{ coverUrl: string }>('/profile/me/cover', { method: 'POST', body: JSON.stringify({ assetId }), signal })
}

export function removeAvatar(signal: AbortSignal) {
  return apiRequest<{ avatarUrl: null }>('/profile/me/avatar', { method: 'DELETE', signal })
}
export function removeCover(signal: AbortSignal) {
  return apiRequest<{ coverUrl: null }>('/profile/me/cover', { method: 'DELETE', signal })
}
