import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { FriendRelationship } from '../api/friend-requests.api'
import { useFriendRequest } from '../hooks/useFriendRequest'
import './friends-list.css'

export function FriendRequestActions(props: {
  receiverId: string
  receiverName?: string
  relationship: FriendRelationship
  onChange: (relationship: FriendRelationship) => void
  onStale: () => void
  showNoneStatus?: boolean
  actionsOnly?: boolean
}) {
  const { t } = useTranslation(['social', 'people', 'home'])
  const { canSend, canAccept, canCancel, canRemove, isSubmitting, failure, submit } = useFriendRequest(props)
  const { status } = props.relationship
  if (status === 'self') return null

  const showStatusBadge = status !== 'none' || props.showNoneStatus !== false
  const badgeClassName = status === 'friends'
    ? 'people-status-badge people-status-badge--friends'
    : status === 'incoming_request'
      ? 'people-status-badge people-status-badge--incoming'
      : 'people-status-badge'

  const buttonClassName = canCancel || canRemove ? 'people-secondary-btn' : 'feed-primary'
  const buttonLabel = isSubmitting
    ? t('friendRequests.saving', { ns: 'social' })
    : t(canSend ? 'friends.add' : canAccept ? 'friends.accept' : canRemove ? 'friends.unfriend' : 'friends.cancel', { ns: 'social' })

  return <div className="friend-request-actions">
    {!props.actionsOnly && showStatusBadge && <span className={badgeClassName} role="status">
      {t(`publicProfile.relationship.${status}`, { ns: 'social' })}
    </span>}
    {!props.actionsOnly && status === 'friends' && <Link
      to={`/chat?with=${encodeURIComponent(props.receiverId)}`}
      className="people-message-link"
      aria-label={props.receiverName
        ? t('chat.open', { ns: 'home', name: props.receiverName })
        : t('friends.message', { ns: 'people' })}
    >
      <FeedIcon name="chat" />
      <span>{t('friends.message', { ns: 'people' })}</span>
    </Link>}
    {(canSend || canAccept || canCancel || canRemove) && <button
      type="button"
      className={buttonClassName}
      disabled={isSubmitting}
      aria-busy={isSubmitting}
      onClick={() => { if (!canRemove || window.confirm(t('friends.confirmUnfriend'))) void submit() }}
    >
      {buttonLabel}
    </button>}
    {canAccept && <button type="button" className="people-secondary-btn" disabled={isSubmitting}
      onClick={() => void submit('reject')}>{t('friends.reject')}</button>}
    {failure === 'error' && <span className="people-inline-error" role="alert">{t('friendRequests.error', { ns: 'social' })}</span>}
    {typeof failure === 'object' && <RateLimitNotice {...failure} />}
  </div>
}
