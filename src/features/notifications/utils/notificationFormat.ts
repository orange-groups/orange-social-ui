import type { NotificationItem } from '../api/notifications.api'

export function getNotificationHref(target: NotificationItem['target']) {
  if (!target) return null
  if (target.type === 'friend_request') return '/friends'
  if (target.type === 'user') return `/profile/${encodeURIComponent(target.id)}`
  if (target.type === 'post') return `/posts/${encodeURIComponent(target.id)}`
  return null
}

export function getNotificationMessageKey(type: string) {
  if (type === 'friend_request_received') return 'friendRequest'
  if (type === 'friend_request_accepted') return 'friendAccepted'
  if (type === 'post_reacted') return 'reaction'
  if (type === 'post_commented') return 'comment'
  return null
}
