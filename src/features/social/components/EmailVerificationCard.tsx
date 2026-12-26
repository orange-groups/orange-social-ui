import { useTranslation } from 'react-i18next'
import { useEmailVerification } from '../../auth'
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
      : <InlineVerificationForm userId={userId} email={email} />}
  </div>
}

function InlineVerificationForm({ userId, email }: { userId: string; email: string }) {
  const { t } = useTranslation('social')
  const { code, changeCode, error, pending, delivery, seconds, submit } = useEmailVerification(userId)

  return <form className="profile-form" onSubmit={event => { event.preventDefault(); void submit('verify') }}>
    <p className="settings-field-hint">{t('auth.verifyDescription', { email })}</p>
    {delivery === 'failed' && <p className="profile-feedback" role="alert">{t('auth.sendFailed')}</p>}
    {delivery === 'sent' && <p className="profile-feedback" role="status">{t('auth.codeSent')}</p>}
    {delivery === 'cooldown' && seconds > 0 && <p className="profile-feedback" role="status">{t('auth.cooldown')}</p>}

    <label htmlFor="settings-verify-code">
      {t('auth.code')}
      <input
        id="settings-verify-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={code}
        disabled={!!pending}
        onChange={event => changeCode(event.target.value)}
        aria-invalid={error ? true : undefined}
      />
    </label>
    {error && <p role="alert" className="profile-feedback">{t(`auth.${error}`)}</p>}

    <div className="profile-form-actions">
      <button type="submit" className="feed-primary" disabled={!!pending} aria-busy={pending === 'verify'}>
        {t(pending === 'verify' ? 'auth.verifying' : 'auth.verify')}
      </button>
      <button
        type="button"
        className="profile-btn"
        disabled={!!pending || seconds > 0}
        onClick={() => void submit('send')}
      >
        {pending === 'send'
          ? t('auth.sendingCode')
          : seconds > 0
            ? t('auth.resendIn', { seconds })
            : t(delivery === 'idle' ? 'auth.sendCode' : 'auth.resendCode')}
      </button>
    </div>
  </form>
}
