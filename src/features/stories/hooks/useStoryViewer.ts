import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ApiError } from '../../../lib/api-client'
import { useRelationshipRevision } from '../../friends'
import { deleteStory, story, viewStory } from '../stories.api'
import type { Story } from '../stories.api'
import { useStoryImage } from './useStoryImage'

export function useStoryViewer(id: string, userId: string | undefined, onViewed: () => void, onRemoved: () => void) {
  const relationship = useRelationshipRevision()
  const [verified, setVerified] = useState(-1)
  const [item, setItem] = useState<Story>()
  const [error, setError] = useState<'unavailable' | 'loadError'>()
  const [loaded, setLoaded] = useState(false)
  const [active, setActive] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const removal = useRef<AbortController | null>(null)
  const notified = useRef(false)
  const image = useStoryImage(item?.mediaUrl)
  const notifyViewed = useEffectEvent(() => {
    if (notified.current) return
    notified.current = true
    onViewed()
  })

  useEffect(() => {
    let request: AbortController | undefined
    let expiry: number | undefined
    function check() {
      request?.abort()
      if (document.hidden) {
        setActive(false)
        return
      }
      const controller = new AbortController()
      request = controller
      void story(id, controller.signal).then(value => {
        if (controller.signal.aborted) return
        clearTimeout(expiry)
        expiry = window.setTimeout(() => setError('unavailable'), Math.max(0, Date.parse(value.expiresAt) - Date.now()))
        setVerified(relationship)
        setItem(value)
        setActive(document.hasFocus())
      }, reason => {
        if (!controller.signal.aborted) setError(reason instanceof ApiError && reason.status === 404 ? 'unavailable' : 'loadError')
      })
    }
    const blur = () => setActive(false)
    check()
    const timer = window.setInterval(check, 15000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    window.addEventListener('blur', blur)
    return () => {
      request?.abort()
      clearTimeout(expiry)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
      window.removeEventListener('blur', blur)
    }
  }, [id, relationship])

  useEffect(() => () => removal.current?.abort(), [id])

  const own = !!item && item.author.id === userId
  const canView = verified === relationship && !!item && loaded && active && !error
  useEffect(() => {
    if (!canView || own || notified.current || document.hidden || !document.hasFocus() || Date.parse(item.expiresAt) <= Date.now()) return
    if (item.viewed) {
      notifyViewed()
      return
    }
    const controller = new AbortController()
    void viewStory(id, controller.signal).then(() => {
      if (controller.signal.aborted) return
      setItem({ ...item, viewed: true })
    }, reason => {
      if (!controller.signal.aborted && reason instanceof ApiError && reason.status === 404) setError('unavailable')
    })
    return () => controller.abort()
  }, [canView, item, id, own])

  async function remove() {
    if (removal.current) return
    const request = new AbortController()
    removal.current = request
    setDeleting(true)
    try {
      await deleteStory(id, request.signal)
      if (!request.signal.aborted) onRemoved()
    } catch {
      if (!request.signal.aborted) { setDeleting(false); setDeleteError(true) }
    } finally {
      removal.current = null
    }
  }

  return {
    item: verified === relationship ? item : undefined, own, image, loaded, canView, remove, deleting, deleteError,
    error: error ?? image?.error,
    onLoad: () => setLoaded(true),
    onError: () => setError('loadError'),
  }
}
