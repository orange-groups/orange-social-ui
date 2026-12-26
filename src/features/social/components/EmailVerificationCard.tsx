import { useTranslation } from 'react-i18next'
import { VerificationLinkControls } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'

export function EmailVerificationCard({ userId, email, isEmailVerified }: {
  userId: string
  email: string
  isEmailVerified: boolean
}) {
  const { t } = useTranslation('social')

  return <div className="settings-email-stack">
    <div className="settings-email-summary">
      <div className="settings-email-meta">
        <span className="settings-email-label">{t('settings.emailSection.currentEmail')}</span>
        <strong className="settings-email-value">{email || t('personalProfile.notProvided')}</strong>
      </div>
      <span className={`settings-status-badge${isEmailVerified ? ' is-verified' : ' is-unverified'}`}>
        <FeedIcon name={isEmailVerified ? 'check' : 'mail'} />
        <span>{t(isEmailVerified ? 'settings.emailSection.statusVerified' : 'settings.emailSection.statusUnverified')}</span>
      </span>
    </div>

    {isEmailVerified
      ? <p className="settings-verified-note" role="status">
        <FeedIcon name="check" />
        <span>{t('auth.verifiedDescription', { email })}</span>
      </p>
      : <>
          <p className="settings-field-hint">{t('auth.verifyDescription', { email })}</p>
          <VerificationLinkControls key={userId} userId={userId} inline />
        </>}
  </div>
}
