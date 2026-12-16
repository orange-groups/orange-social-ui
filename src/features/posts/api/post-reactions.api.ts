import { apiRequest } from '../../../lib/api-client'
import type { PersonalPost } from './posts.api'

export type PostReactionState = {
  postId: string
  reactionCount: number
  currentUserReaction: PersonalPost['currentUserReaction']
}

export function setPostReaction(postId: string, type: PostReactionState['currentUserReaction']) {
  return apiRequest<PostReactionState>(`/posts/${encodeURIComponent(postId)}/reaction`, {
    method: type ? 'PUT' : 'DELETE',
    body: type ? JSON.stringify({ type }) : undefined,
  })
}
