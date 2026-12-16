import { createContext, useContext } from 'react'
import type { PersonalPost } from './api/posts.api'

type SavedPosts = {
  posts: readonly PersonalPost[]
  toggleSaved: (post: PersonalPost) => void
  syncSaved: (id: string, post: PersonalPost | null) => void
}

export const SavedPostsContext = createContext<SavedPosts | null>(null)

export function useSavedPosts() {
  const value = useContext(SavedPostsContext)
  if (!value) throw new Error('SavedPostsProvider is missing.')
  return value
}
