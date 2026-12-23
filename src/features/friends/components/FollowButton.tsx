import { useTranslation } from 'react-i18next'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import type { FollowSummary } from '../api/follows.api'
import { useFollow } from '../hooks/useFollow'
import './friends-list.css'

type FollowButtonProps = {
  userId: string
  name: string
  isFollowing: boolean
  onChange: (summary: FollowSummary) => void
}

export function FollowButton({ userId, name, isFollowing, onChange }: FollowButtonProps) {
  const { t } = useTranslation('social')
  const { status, update } = useFollow(userId, onChange)
  const label = t(isFollowing ? 'follow.remove' : 'follow.add')

  return <div className="friend-request-actions">
    <button type="button" className={isFollowing ? 'people-secondary-btn' : 'feed-primary'}
      disabled={status === 'saving'} aria-busy={status === 'saving'} aria-label={`${label} ${name}`}
      onClick={() => void update(!isFollowing)}>
      {status === 'saving' ? t('profileEditor.saving') : label}
    </button>
    {status === 'error' && <span role="alert" className="people-inline-error">{t('follow.error')}</span>}
    {typeof status === 'object' && <RateLimitNotice {...status} />}
  </div>
}
