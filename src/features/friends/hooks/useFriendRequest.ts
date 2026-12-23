import { useRef, useState } from 'react'
import { invalidateRelationships } from '../relationship-store'
import { clearRelationshipFeedback, reportRelationshipConflict } from '../relationship-feedback'
import { ApiError, writeFailure, type WriteFailure } from '../../../lib/api-client'
import { acceptFriendRequest, cancelFriendRequest, rejectFriendRequest, removeFriend, sendFriendRequest } from '../api/friend-requests.api'
import type { FriendRelationship } from '../api/friend-requests.api'

export function useFriendRequest({ receiverId, relationship, onChange, onStale }: {
  receiverId: string
  relationship: FriendRelationship
  onChange: (relationship: FriendRelationship) => void
  onStale: () => void
}) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [failure, setFailure] = useState<WriteFailure>()
  const isPending = useRef(false)
  const canSend = relationship.status === 'none'
  const requestId = relationship.requestId
  const canAccept = relationship.status === 'incoming_request' && !!requestId
  const canCancel = relationship.status === 'outgoing_request' && !!requestId

  const canRemove = relationship.status === 'friends'

  async function submit(action?: 'reject') {
    if (isPending.current || (!canSend && !canAccept && !canCancel && !canRemove)) return
    if (action === 'reject' && !canAccept) return
    isPending.current = true
    setIsSubmitting(true)
    setFailure(undefined)
    clearRelationshipFeedback()
    try {
      if (canRemove) {
        await removeFriend(receiverId)
        onChange({ status: 'none', requestId: null })
      } else if (requestId && canAccept && action === 'reject') {
        await rejectFriendRequest(requestId)
        onChange({ status: 'none', requestId: null })
      } else if (requestId && canAccept) {
        await acceptFriendRequest(requestId)
        onChange({ status: 'friends', requestId: null })
      } else if (requestId && canCancel) {
        await cancelFriendRequest(requestId)
        onChange({ status: 'none', requestId: null })
      } else {
        const request = await sendFriendRequest(receiverId)
        onChange({ status: 'outgoing_request', requestId: request.id })
      }
      invalidateRelationships()
    } catch (error) {
      if (error instanceof ApiError && [404, 409].includes(error.status)) {
        reportRelationshipConflict(error)
        invalidateRelationships()
        onStale()
      } else setFailure(writeFailure(error))
    } finally {
      isPending.current = false
      setIsSubmitting(false)
    }
  }

  return { canSend, canAccept, canCancel, canRemove, isSubmitting, failure, submit }
}
