import { useLayoutEffect } from 'react'
import { useHomeFeed, type ReadingPosition } from '../home-feed-context'

function capture(panel: HTMLElement, top: number): ReadingPosition {
  if (top > 0 && !panel.hidden) {
    for (const post of panel.querySelectorAll<HTMLElement>('article[id]')) {
      const rect = post.getBoundingClientRect()
      if (rect.bottom > 100 && rect.top < window.innerHeight) {
        return { top, anchor: { id: post.id, offset: rect.top } }
      }
    }
  }
  return { top }
}

export function useFeedScroll() {
  const { mode, positions, primary } = useHomeFeed()
  const isRechecking = mode === 'recommended' && primary.isRechecking
  useLayoutEffect(() => {
    // After a friendship change the cached cards stay hidden until access is confirmed.
    if (isRechecking) return
    const panel = document.querySelector<HTMLElement>('[data-feed-panel]:not([hidden])')
    if (!panel) return
    const cache = positions.current
    const position = cache[mode]
    const anchor = position?.anchor
    const post = anchor && panel.querySelector<HTMLElement>(`#${CSS.escape(anchor.id)}`)
    // A newly published post or a removed card above the reader can change the absolute offset.
    const target = post ? window.scrollY + post.getBoundingClientRect().top - anchor.offset : position?.top ?? 0
    if (!window.location.hash) window.scrollTo({ top: target, behavior: 'instant' })
    let top = window.scrollY
    const remember = () => { top = window.scrollY }
    window.addEventListener('scroll', remember, { passive: true })
    return () => {
      window.removeEventListener('scroll', remember)
      cache[mode] = capture(panel, top)
    }
  }, [mode, positions, isRechecking])
}
