import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useIncomingMessages, type MessageAlert } from '../../chat'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { getNotifications, markNotificationRead } from '../api/notifications.api'
import type { NotificationItem } from '../api/notifications.api'
import { getNotificationHref, getNotificationMessageKey } from '../utils/notificationFormat'
import './notifications.css'

const AUTO_DISMISS_MS = 5000
const MAX_QUEUED = 5

export function NotificationCenterToast({
  signal,
  onRead,
}: {
  signal: number
  onRead: () => void
}) {
  const { t } = useTranslation('social')
  const navigate = useNavigate()
  const [queue, setQueue] = useState<(NotificationItem | MessageAlert)[]>([])
  const enqueue = useCallback((items: (NotificationItem | MessageAlert)[]) => {
    setQueue(current => [...current, ...items].slice(-MAX_QUEUED))
  }, [])
  useIncomingMessages(enqueue)
  const [paused, setPaused] = useState(false)
  const seenIds = useRef<Set<string>>(new Set())
  const initialized = useRef(false)
  const active = queue[0] ?? null

  const dismiss = useCallback(() => {
    setPaused(false)
    setQueue(current => current.slice(1))
  }, [])

  // Seed seen notification IDs on mount so existing unread items do not pop up on reload.
  useEffect(() => {
    const controller = new AbortController()
    void getNotifications(controller.signal, { unreadOnly: true, limit: 15 }).then(
      page => {
        if (controller.signal.aborted) return
        for (const item of page.items) seenIds.current.add(item.id)
        initialized.current = true
      },
      () => {
        initialized.current = true
      },
    )
    return () => controller.abort()
  }, [])

  // Fetch unread items when a realtime notifications:changed event fires.
  useEffect(() => {
    if (signal === 0 || !initialized.current) return
    const controller = new AbortController()
    void getNotifications(controller.signal, { unreadOnly: true, limit: 5 }).then(
      page => {
        if (controller.signal.aborted) return
        const fresh: NotificationItem[] = []
        for (const item of page.items) {
          if (!seenIds.current.has(item.id)) {
            seenIds.current.add(item.id)
            fresh.push(item)
          }
        }
        if (fresh.length > 0) {
          enqueue(fresh)
        }
      },
      () => { /* Ignore transient network errors for toast popups. */ },
    )
    return () => controller.abort()
  }, [signal, enqueue])

  useEffect(() => {
    if (!active || paused) return
    const timer = window.setTimeout(dismiss, AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [active, paused, dismiss])

  if (!active) return null

  const isChat = 'chat' in active
  const messageKey = isChat ? 'incomingMessage' : getNotificationMessageKey(active.type)
  const message = messageKey && active.actor
    ? t(`notificationInbox.${messageKey}`, { name: active.actor.fullName })
    : isChat ? '' : active.content

  function handleOpen() {
    if (!active) return
    dismiss()
    if ('chat' in active) {
      void navigate(`/chat?with=${encodeURIComponent(active.actor.id)}`)
      return
    }
    void markNotificationRead(active.id).then(onRead, () => { /* Ignore if already read. */ })
    void navigate(getNotificationHref(active.target) ?? '/notifications')
  }

  return (
    <div className="notifications-center-overlay" aria-live="polite" aria-atomic="true">
      <div
        key={active.id}
        className="notifications-center-toast"
        role="status"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="notifications-center-toast-accent" aria-hidden="true" />
        <div className="notifications-center-toast-header">
          <span className="notifications-center-toast-label">
            <FeedIcon name={isChat ? 'chat' : 'bell'} />
            <span>{t(isChat ? 'notificationInbox.messageTitle' : 'notificationInbox.newTitle')}</span>
            {queue.length > 1 && (
              <span className="notifications-center-toast-more">+{queue.length - 1}</span>
            )}
          </span>
          <button
            type="button"
            className="notifications-center-toast-close"
            aria-label={t('notificationInbox.dismiss')}
            onClick={dismiss}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <button type="button" className="notifications-center-toast-body" onClick={handleOpen}>
          <span className="notifications-center-toast-avatar">
            {active.actor
              ? <MemberAvatar user={active.actor} />
              : <span className="notifications-avatar-fallback" aria-hidden="true"><FeedIcon name="bell" /></span>}
          </span>
          <span className="notifications-center-toast-message">{message}</span>
        </button>

        <div className="notifications-center-toast-actions">
          <button type="button" className="feed-primary notifications-center-toast-view" onClick={handleOpen}>
            {t('notificationInbox.view')}
          </button>
        </div>
      </div>
    </div>
  )
}
