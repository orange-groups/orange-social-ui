import { useEffect, useRef, useState } from 'react'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notifications.api'
import type { NotificationItem } from '../api/notifications.api'
import { useNotifications } from '../notifications-context'

export function useNotificationsInbox() {
  const { unreadCount, revision, blockRevision, invalidate } = useNotifications()
  const [loadedAccess, setLoadedAccess] = useState(blockRevision)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [loadedRevision, setLoadedRevision] = useState<number | null>(null)
  const [listError, setListError] = useState(false)
  const [actionError, setActionError] = useState(false)
  const [moreStatus, setMoreStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [isUpdating, setIsUpdating] = useState(false)
  const updateLock = useRef(false)
  const moreRequest = useRef<AbortController | null>(null)
  const refreshLimit = useRef<number | undefined>(undefined)

  useEffect(() => {
    const controller = new AbortController()
    void getNotifications(controller.signal, { unreadOnly, limit: refreshLimit.current }).then(
      page => {
        if (controller.signal.aborted) return
        setItems(page.items)
        setCursor(page.nextCursor)
        setListError(false)
        setMoreStatus('idle')
        setLoadedRevision(revision)
        setLoadedAccess(blockRevision)
      },
      () => { if (!controller.signal.aborted) setListError(true) },
    )
    return () => {
      controller.abort()
      moreRequest.current?.abort()
    }
  }, [revision, unreadOnly, blockRevision])

  function changeFilter(next: boolean) {
    if (next === unreadOnly) return
    setUnreadOnly(next)
    setItems([])
    setCursor(null)
    setLoadedRevision(null)
    setListError(false)
    setActionError(false)
    setMoreStatus('idle')
    refreshLimit.current = undefined
  }

  async function loadMore() {
    if (loadedRevision !== revision || !cursor || moreRequest.current) return
    const controller = new AbortController()
    moreRequest.current = controller
    setMoreStatus('loading')
    try {
      const page = await getNotifications(controller.signal, { unreadOnly, cursor })
      if (controller.signal.aborted) return
      const newItems = new Map(page.items.map(item => [item.id, item]))
      for (const item of items) newItems.delete(item.id)
      refreshLimit.current = items.length + newItems.size
      setItems(current => [...current, ...newItems.values()])
      setCursor(page.nextCursor)
      setMoreStatus('idle')
    } catch {
      if (!controller.signal.aborted) setMoreStatus('error')
    } finally {
      if (moreRequest.current === controller) moreRequest.current = null
    }
  }

  async function markRead(id?: string) {
    if (updateLock.current) return
    updateLock.current = true
    setIsUpdating(true)
    setActionError(false)
    try {
      if (id) {
        await markNotificationRead(id)
        setItems(current => current.map(item => item.id === id ? { ...item, isRead: true } : item))
      } else {
        await markAllNotificationsRead()
        setItems(current => current.map(item => item.isRead ? item : { ...item, isRead: true }))
      }
      invalidate()
    } catch {
      setActionError(true)
    } finally {
      updateLock.current = false
      setIsUpdating(false)
    }
  }

  function retry() {
    setListError(false)
    invalidate()
  }

  return {
    items: loadedAccess === blockRevision ? items : [], unreadCount, listError, actionError,
    isUpdating, unreadOnly, changeFilter,
    retry, markRead, loadMore,
    isLoading: (loadedRevision === null || loadedAccess !== blockRevision) && !listError,
    canLoadMore: !!cursor && loadedRevision === revision,
    moreStatus,
  }
}
