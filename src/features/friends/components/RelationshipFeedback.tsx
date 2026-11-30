import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { clearRelationshipFeedback, useRelationshipFeedback } from '../relationship-feedback'
import './friends-list.css'

/** Keep conflict/cooldown feedback visible while relationship views remount to refresh. */
export function RelationshipFeedback() {
  const { t } = useTranslation('social')
  const feedback = useRelationshipFeedback()
  useEffect(() => () => clearRelationshipFeedback(), [])
  if (!feedback) return null

  return <div className="feed-card friends-feedback">
    <div role="alert">
      <p>{t('friendRequests.staleError')}</p>
      {feedback.message && <p>{feedback.message}</p>}
    </div>
    <button type="button" className="friends-list-cancel" onClick={clearRelationshipFeedback}>{t('friendRequests.dismiss')}</button>
  </div>
}
