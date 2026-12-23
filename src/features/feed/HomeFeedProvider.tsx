import { useRef, useState, type ReactNode } from 'react'
import { useMatch } from 'react-router-dom'
import { useSession } from '../auth'
import { useFeedPage, type FeedMode } from './hooks/useFeedPage'
import { HomeFeedContext, type ReadingPosition } from './home-feed-context'

function useHomePages() {
  const { user } = useSession()
  const atHome = !!useMatch('/home')
  const [mode, setMode] = useState<FeedMode>('recommended')
  const positions = useRef<Partial<Record<FeedMode, ReadingPosition>>>({})
  const primary = useFeedPage(user ? 'recommended' : 'public', atHome && mode === 'recommended')
  const friends = useFeedPage('friends', atHome && mode === 'friends')
  const following = useFeedPage('following', atHome && mode === 'following')
  function resetRecommendedPosition() {
    delete positions.current.recommended
  }
  return { mode, setMode, positions, primary, friends, following, resetRecommendedPosition }
}

export type HomePages = ReturnType<typeof useHomePages>

/** The account's shell outlives its route screens. Keep data here, not hidden post components. */
export function HomeFeedProvider({ children }: { children: ReactNode }) {
  const pages = useHomePages()
  return <HomeFeedContext value={pages}>{children}</HomeFeedContext>
}
