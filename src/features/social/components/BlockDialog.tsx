import { useTranslation } from 'react-i18next'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import { useBlock, type FriendSummary } from '../../friends'
import { ProfileDialog } from './ProfileDialog'
import '../profile.css'

type Props = {
  person: FriendSummary
  action: 'block' | 'unblock'
  onClose: () => void
  onSuccess: () => void
}

export function BlockDialog({ person, action, onClose, onSuccess }: Props) {
  const { t } = useTranslation(['people', 'social'])
  const isBlocking = action === 'block'
  const { status, confirm } = useBlock(person.id, isBlocking, onSuccess)
  const isBusy = status === 'saving'
  const title = t(isBlocking ? 'blocks.confirm' : 'blocks.confirmRemove', { name: person.fullName })

  return <ProfileDialog title={title} onClose={onClose} isBusy={isBusy}>
    <div>{t(isBlocking ? 'blocks.description' : 'blocks.removeDescription')}</div>
    {isBlocking && <p className="profile-private-note">{t('blocks.publicNote')}</p>}
    {status === 'error' && <span className="profile-feedback" role="alert">{t('blocks.error')}</span>}
    {typeof status === 'object' && <RateLimitNotice {...status} />}
    <div className="profile-form-actions">
      <button type="button" className="profile-btn" disabled={isBusy} onClick={onClose}>
        {t('profileEditor.cancel', { ns: 'social' })}
      </button>
      <button type="button" className="feed-primary" disabled={isBusy} aria-busy={isBusy} onClick={() => void confirm()}>
        {isBusy ? t('profileEditor.saving', { ns: 'social' }) : t(isBlocking ? 'blocks.add' : 'blocks.remove')}
      </button>
    </div>
  </ProfileDialog>
}
