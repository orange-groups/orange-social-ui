import { apiRequest } from '../../lib/api-client'
import type { ResourcePage } from '../../hooks/usePagedResource'
export type ChatUser = { id: string; fullName: string; avatarUrl: string | null }
export type Message = { id: string; conversationId: string; senderId: string; content: string; createdAt: string; sequence: number }
export type Conversation = { id: string; peer: ChatUser | null; latestMessage: Message | null; unreadCount: number; lastReadMessageId: string | null; peerLastReadMessageId: string | null; canSend: boolean; updatedAt: string }
export function conversations(signal: AbortSignal, cursor?: string) {
  return apiRequest<ResourcePage<Conversation>>(`/chat/conversations${cursor ? `?${new URLSearchParams({ cursor })}` : ''}`, { signal })
}
export function openChat(userId: string, signal: AbortSignal) {
  return apiRequest<{ conversation: Conversation | null; canSend: boolean }>(`/chat/with/${encodeURIComponent(userId)}`, { signal })
}
export function messages(id: string, signal: AbortSignal, options: { cursor?: string; after?: string } = {}) {
  const query = new URLSearchParams()
  if (options.cursor) query.set('cursor', options.cursor)
  if (options.after) query.set('after', options.after)
  return apiRequest<ResourcePage<Message>>(`/chat/conversations/${encodeURIComponent(id)}/messages?${query}`, { signal })
}
export function sendMessage(receiverId: string, requestId: string, content: string, signal: AbortSignal) {
  return apiRequest<Message>('/chat/messages', { method: 'POST', body: JSON.stringify({ receiverId, requestId, content }), signal })
}
export function readMessages(id: string, messageId: string, signal: AbortSignal) {
  return apiRequest<{ conversationId: string; lastReadMessageId: string }>(`/chat/conversations/${encodeURIComponent(id)}/read`, { method: 'POST', body: JSON.stringify({ messageId }), signal })
}
