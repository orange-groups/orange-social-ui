import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { NotificationItem } from '../api/notifications.api'
import { useNotificationsInbox } from '../hooks/useNotificationsInbox'
import { groupNotificationsByDay } from '../utils/groupNotificationsByDay'
import type { NotificationDayGroup } from '../utils/groupNotificationsByDay'
import './notifications.css'

function getNotificationHref(target: NotificationItem['target']) {
  if (!target) return null
  if (target.type === 'friend_request') return '/friends'
  if (target.type === 'user') return `/profile/${encodeURIComponent(target.id)}`
  if (target.type === 'post') return `/posts/${encodeURIComponent(target.id)}`
  return null
}

function getNotificationMessageKey(type: string) {
  if (type === 'friend_request_received') return 'friendRequest'
  if (type === 'friend_request_accepted') return 'friendAccepted'
  if (type === 'post_reacted') return 'reaction'
  if (type === 'post_commented') return 'comment'
  return null
}

function formatItemTime(createdAt: string, formatter: Intl.DateTimeFormat) {
  const parsed = new Date(createdAt)
  return Number.isNaN(parsed.getTime()) ? '' : formatter.format(parsed)
}

export function NotificationsInbox() {
  const { t, i18n } = useTranslation(['social', 'activity'])
  const groupIdPrefix = useId()
  const {
    items, unreadCount, isLoading, listError, actionError, isUpdating,
    canLoadMore, moreStatus, retry, markRead, loadMore, unreadOnly, changeFilter,
  } = useNotificationsInbox()

  const dayFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' })
  const timeFormatter = new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' })

  const hasUnreadLoaded = items.some(item => !item.isRead)
  const canMarkAll = !isUpdating && ((unreadCount ?? 0) > 0 || hasUnreadLoaded)
  const filteredItems = unreadOnly ? items.filter(item => !item.isRead) : items
  const groups = groupNotificationsByDay(filteredItems)

  function getGroupLabel(group: NotificationDayGroup) {
    if (group.kind === 'today') return t('notifications.today', { ns: 'activity' })
    if (group.kind === 'yesterday') return t('notifications.yesterday', { ns: 'activity' })
    if (group.kind === 'date' && group.date) return dayFormatter.format(group.date)
    return t('notifications.earlier', { ns: 'activity' })
  }

  return <section className="social-card notifications-inbox" aria-busy={isLoading || undefined}>
    <header className="notifications-inbox-header">
      <div className="notifications-inbox-heading">
        <h2>
          {t('notifications.title')}
          {unreadCount !== null && <span className="notifications-inbox-count" data-empty={unreadCount === 0 || undefined}>
            {unreadCount > 0
              ? t('notifications.unreadSummary', { ns: 'activity', count: unreadCount })
              : t('notifications.allCaughtUp', { ns: 'activity' })}
          </span>}
        </h2>
        <p className="notifications-inbox-subtitle">{t('notifications.description')}</p>
      </div>
      <button type="button" className="notifications-mark-all" disabled={!canMarkAll} onClick={() => void markRead()}>
        {t('notifications.markAll')}
      </button>
    </header>

    <div className="notifications-inbox-controls">
      <div className="notifications-filters" role="group" aria-label={t('notifications.filterLabel', { ns: 'activity' })}>
        <button type="button" className="notifications-filter-btn" aria-pressed={!unreadOnly} onClick={() => changeFilter(false)}>
          {t('notifications.filterAll', { ns: 'activity' })}
        </button>
        <button type="button" className="notifications-filter-btn" aria-pressed={unreadOnly} onClick={() => changeFilter(true)}>
          {t('notifications.filterUnread', { ns: 'activity' })}
        </button>
      </div>
    </div>

    {isLoading && <p className="notifications-status" role="status">{t('notificationInbox.loading')}</p>}

    {listError && <div className="notifications-alert" role="alert">
      <p>{t('notificationInbox.loadError')}</p>
      <button type="button" className="feed-primary" onClick={retry}>{t('personalProfile.retry')}</button>
    </div>}

    {actionError && <div className="notifications-alert" role="alert">
      <p>{t('notificationInbox.updateError')}</p>
    </div>}

    {!isLoading && !listError && !unreadOnly && items.length === 0 && <div className="notifications-empty">
      <span className="notifications-empty-icon" aria-hidden="true"><FeedIcon name="bell" /></span>
      <h3>{t('notificationInbox.empty')}</h3>
      <p>{t('notifications.emptyHint', { ns: 'activity' })}</p>
      <Link className="feed-primary" to="/home">{t('notifications.backToFeed', { ns: 'activity' })}</Link>
    </div>}

    {!isLoading && !listError && unreadOnly && filteredItems.length === 0 && <div className="notifications-empty">
      <span className="notifications-empty-icon" aria-hidden="true"><FeedIcon name="check" /></span>
      <h3>{t('notifications.emptyUnreadTitle', { ns: 'activity' })}</h3>
      <p>{t('notifications.emptyUnreadHint', { ns: 'activity' })}</p>
      <button type="button" className="feed-primary" onClick={() => changeFilter(false)}>
        {t('notifications.showAll', { ns: 'activity' })}
      </button>
    </div>}

    {groups.length > 0 && <div className="notifications-groups">
      {groups.map(group => {
        const headingId = `${groupIdPrefix}-${group.key}`
        return <section className="notifications-day-group" key={group.key} aria-labelledby={headingId}>
          <h3 id={headingId} className="notifications-day-heading">{getGroupLabel(group)}</h3>
          <ul className="notifications-list">
            {group.items.map(item => {
              const messageKey = getNotificationMessageKey(item.type)
              const message = messageKey && item.actor
                ? t(`notificationInbox.${messageKey}`, { name: item.actor.fullName })
                : item.content
              const href = getNotificationHref(item.target)
              const formattedTime = formatItemTime(item.createdAt, timeFormatter)
              return <li key={item.id} className={`notifications-item ${item.isRead ? 'is-read' : 'is-unread'}`}>
                <div className="notifications-avatar-wrap">
                  {item.actor
                    ? <MemberAvatar user={item.actor} />
                    : <span className="notifications-avatar-fallback" aria-hidden="true"><FeedIcon name="bell" /></span>}
                  {!item.isRead && <span className="notifications-unread-dot" aria-hidden="true" />}
                </div>
                <div className="notifications-item-body">
                  <p className="notifications-item-message">
                    {href ? <Link className="notifications-item-link" to={href}>{message}</Link> : <span>{message}</span>}
                  </p>
                  <div className="notifications-item-meta">
                    {formattedTime && <time dateTime={item.createdAt}>{formattedTime}</time>}
                    <span className={`notifications-state-pill ${item.isRead ? 'is-read' : 'is-unread'}`}>
                      {t(item.isRead ? 'notifications.statusRead' : 'notifications.statusUnread', { ns: 'activity' })}
                    </span>
                  </div>
                </div>
                {!item.isRead && <button
                  type="button"
                  className="notifications-item-action"
                  disabled={isUpdating}
                  aria-label={`${t('notifications.markReadFor', { ns: 'activity' })}: ${message}`}
                  onClick={() => void markRead(item.id)}
                >
                  <FeedIcon name="check" />
                  <span>{t('notifications.markRead')}</span>
                </button>}
              </li>
            })}
          </ul>
        </section>
      })}
    </div>}

    {moreStatus === 'error' && <div className="notifications-alert" role="alert">
      <p>{t('notificationInbox.loadError')}</p>
    </div>}

    {!isLoading && !listError && (canLoadMore || filteredItems.length > 0) && <div className="notifications-footer">
      {canLoadMore
        ? <button type="button" className="feed-primary" disabled={moreStatus === 'loading'} onClick={() => void loadMore()}>
            {moreStatus === 'loading' ? t('notifications.loadingMore', { ns: 'activity' }) : t('notificationInbox.more')}
          </button>
        : <p className="notifications-end"><FeedIcon name="check" /><span>{t('notifications.endOfList', { ns: 'activity' })}</span></p>}
    </div>}
  </section>
}
