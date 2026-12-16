import { createContext, useContext } from 'react'

type SavedPosts = {
  ids: readonly string[]
  toggleSaved: (id: string) => void
  forgetSaved: (ids: string[]) => void
}

export const SavedPostsContext = createContext<SavedPosts | null>(null)

export function useSavedPosts() {
  const value = useContext(SavedPostsContext)
  if (!value) throw new Error('SavedPostsProvider is missing.')
  return value
}
