import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { useChatThread } from '../useChatThread'

export function useChatViewport(thread: ReturnType<typeof useChatThread>, accountId?: string) {
  const viewport = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const [away, setAway] = useState(false)
  const latest = thread.items.at(-1)
  const previous = useRef<string>(undefined)

  function onScroll() {
    const root = viewport.current
    if (!root) return
    pinned.current = root.scrollHeight - root.clientHeight - root.scrollTop < 24
    setAway(!pinned.current)
  }

  function jumpToLatest() {
    const root = viewport.current
    if (root) root.scrollTop = root.scrollHeight
    onScroll()
  }

  useLayoutEffect(() => {
    if (!latest) return
    // History can fill in above an already visible outgoing bubble.
    if (!previous.current || pinned.current || (previous.current !== latest.id && latest.senderId === accountId)) jumpToLatest()
    previous.current = latest.id
  }, [latest, thread.items.length, accountId])

  useEffect(() => {
    const root = viewport.current
    if (!root) return
    const observer = new ResizeObserver(() => {
      if (pinned.current) root.scrollTop = root.scrollHeight
      onScroll()
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const markVisible = useEffectEvent(() => {
    const root = viewport.current
    if (!root?.clientHeight || document.visibilityState !== 'visible' || !document.hasFocus()) return
    const bounds = root.getBoundingClientRect()
    const nodes = root.querySelectorAll<HTMLElement>('[data-message]:not([data-delivery])')
    for (let index = nodes.length - 1; index >= 0; index--) {
      const node = nodes[index]
      const box = node.getBoundingClientRect()
      if (box.bottom <= bounds.top) break
      // A message taller than the viewport can only be acknowledged by its end.
      const fits = box.top >= bounds.top - 1 || box.height > bounds.height
      if (fits && box.bottom <= bounds.bottom + 1 && node.dataset.message) {
        void thread.markRead(node.dataset.message)
        break
      }
    }
  })
  useEffect(() => {
    const root = viewport.current
    if (!root) return
    const check = () => markVisible()
    const observer = new IntersectionObserver(check, { root, threshold: 1 })
    root.querySelectorAll('.chat-message-end').forEach(node => observer.observe(node))
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [thread.items, thread.conversation?.id])

  async function older() {
    const root = viewport.current
    const first = root?.querySelector<HTMLElement>('[data-message]')
    const top = first?.getBoundingClientRect().top
    await thread.loadMore()
    requestAnimationFrame(() => {
      if (root && first?.isConnected && top !== undefined) {
        root.scrollTop += first.getBoundingClientRect().top - top
        onScroll()
      }
    })
  }

  return { viewport, away, onScroll, jumpToLatest, older }
}
