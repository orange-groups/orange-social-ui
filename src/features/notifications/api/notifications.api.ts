import { apiRequest } from '../../../lib/api-client'

export type NotificationItem = {
  id: string
  type: string
  actor: { id: string; fullName: string; avatarUrl: string | null } | null
  content: string
  target: { type: 'friend_request' | 'user' | 'post'; id: string } | null
  isRead: boolean
  createdAt: string
}

type NotificationPage = { items: NotificationItem[]; nextCursor: string | null }

type NotificationQuery = { unreadOnly: boolean; cursor?: string; limit?: number }

export function getNotifications(signal: AbortSignal, { unreadOnly, cursor, limit }: NotificationQuery) {
  const query = new URLSearchParams()
  if (unreadOnly) query.set('unreadOnly', 'true')
  if (cursor) query.set('cursor', cursor)
  if (limit) query.set('limit', String(Math.min(limit, 50)))
  return apiRequest<NotificationPage>(query.size ? `/notifications?${query}` : '/notifications', { signal })
}

export function getUnreadCount(signal: AbortSignal) {
  return apiRequest<{ unreadCount: number }>('/notifications/unread-count', { signal })
}

export function markNotificationRead(id: string) {
  return apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })
}

export function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', { method: 'PATCH' })
}
