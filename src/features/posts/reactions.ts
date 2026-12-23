import type { PostReaction } from './api/posts.api'

export const POST_REACTIONS: readonly PostReaction[] = ['love', 'like', 'haha', 'wow', 'sad', 'angry']

export const REACTION_EMOJI: Record<PostReaction, string> = {
  love: '❤️',
  like: '👍',
  haha: '😆',
  wow: '😮',
  sad: '😢',
  angry: '😡',
}
