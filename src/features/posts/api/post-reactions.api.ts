import { apiRequest } from '../../../lib/api-client'

export type PostReactionState = {
  postId: string
  reactionCount: number
  currentUserReaction: 'love' | null
}

export function setPostLove(postId: string, isLoved: boolean) {
  return apiRequest<PostReactionState>(`/posts/${encodeURIComponent(postId)}/reaction`, {
    method: isLoved ? 'PUT' : 'DELETE',
  })
}
