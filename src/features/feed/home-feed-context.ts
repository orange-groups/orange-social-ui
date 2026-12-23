import { createContext, useContext } from 'react'
import type { HomePages } from './HomeFeedProvider'

export type ReadingPosition = { top: number; anchor?: { id: string; offset: number } }
export const HomeFeedContext = createContext<HomePages | null>(null)

export function useHomeFeed() {
  const value = useContext(HomeFeedContext)
  if (!value) throw new Error('HomeFeedProvider is missing')
  return value
}
