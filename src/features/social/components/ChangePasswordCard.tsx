import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useChangePassword } from '../../auth'
import { ProfileDialog } from './ProfileDialog'

export function ChangePasswordCard({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('social')
  const { t: auth } = useTranslation('auth')
  const { error, isSaving, submit } = useChangePassword()
  const hintId = useId()

  return <ProfileDialog title={t('profile.password')} onClose={onClose} isBusy={isSaving}>
    <form className="profile-form" method="post" onSubmit={event => void submit(event)} aria-busy={isSaving}>
      <label>
        {auth('changePassword.current')}
        <input name="currentPassword" type="password" autoComplete="current-password" required disabled={isSaving} />
      </label>
      <label>
        {t('profile.newPassword')}
        <input name="newPassword" type="password" autoComplete="new-password" aria-describedby={hintId} required disabled={isSaving} />
      </label>
      <label>
        {auth('changePassword.confirm')}
        <input name="confirmPassword" type="password" autoComplete="new-password" required disabled={isSaving} />
      </label>
      <p id={hintId} className="feed-muted">{auth('errors.passwordPolicy')} {auth('changePassword.sessionNotice')}</p>
      {error && <p role="alert" className="profile-feedback">
        {error === 'passwordRule' ? auth('errors.passwordPolicy') : auth(`changePassword.${error}`)}
      </p>}
      <div className="profile-form-actions">
        <button type="submit" className="feed-primary" disabled={isSaving}>
          {isSaving ? auth('changePassword.saving') : t('profile.changePassword')}
        </button>
        <button type="button" className="profile-btn" disabled={isSaving} onClick={onClose}>
          {t('profileEditor.cancel')}
        </button>
      </div>
    </form>
  </ProfileDialog>
}
