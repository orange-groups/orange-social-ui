import { useTranslation } from 'react-i18next'
import type { FriendRelationship } from '../api/friend-requests.api'
import './friends-list.css'
import { useFriendRequest } from '../hooks/useFriendRequest'

export function FriendRequestActions(props: {
  receiverId: string
  relationship: FriendRelationship
  onChange: (relationship: FriendRelationship) => void
  onStale: () => void
}) {
  const { t } = useTranslation('social')
  const { canSend, canAccept, canCancel, canRemove, isSubmitting, hasError, submit } = useFriendRequest(props)
  const { status } = props.relationship
  if (status === 'self') return null

  return <>
    <span role="status">{t(`publicProfile.relationship.${status}`)}</span>
    {(canSend || canAccept || canCancel || canRemove) && <button type="button" className="feed-primary" disabled={isSubmitting} aria-busy={isSubmitting}
      onClick={() => {
        if (!canRemove || window.confirm(t('friends.confirmUnfriend'))) void submit()
      }}>
      {isSubmitting ? t('friendRequests.saving') : t(canSend ? 'friends.add' : canAccept ? 'friends.accept' : canRemove ? 'friends.unfriend' : 'friends.cancel')}
    </button>}
    {canAccept && <button type="button" className="friends-list-cancel" disabled={isSubmitting} aria-busy={isSubmitting}
      onClick={() => void submit('reject')}>{t('friends.reject')}</button>}
    {hasError && <span role="alert">{t('friendRequests.error')}</span>}
  </>
}
