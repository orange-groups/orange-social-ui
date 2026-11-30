import { apiRequest } from '../../../lib/api-client'
import type { FriendRelationship } from '../../friends'

export type PublicProfile = {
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

export function getPublicProfile(userId: string, signal: AbortSignal) {
  return apiRequest<PublicProfile>(`/profile/${encodeURIComponent(userId)}`, { signal })
}

export function updateAvatar(file: File, signal?: AbortSignal) {
  const body = new FormData()
  body.append('file', file)
  return apiRequest<{ avatarUrl: string }>('/profile/me/avatar', { method: 'POST', body, signal })
}

export function updateCover(file: File, signal?: AbortSignal) {
  const body = new FormData()
  body.append('file', file)
  return apiRequest<{ coverUrl: string }>('/profile/me/cover', { method: 'POST', body, signal })
}

export function removeAvatar(signal: AbortSignal) {
  return apiRequest<{ avatarUrl: null }>('/profile/me/avatar', { method: 'DELETE', signal })
}
export function removeCover(signal: AbortSignal) {
  return apiRequest<{ coverUrl: null }>('/profile/me/cover', { method: 'DELETE', signal })
}
