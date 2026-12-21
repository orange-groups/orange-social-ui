import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { AuthField } from '../components/AuthField'
import { useEmailVerification } from '../hooks/useEmailVerification'
import { useSession } from '../session.store'

export function VerifyEmailPage() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  if (!user) return null
  return <AuthLayout title={t(user.isEmailVerified ? 'auth.verified' : 'auth.verifyTitle')}
    description={t(user.isEmailVerified ? 'auth.verifiedDescription' : 'auth.verifyDescription', { email: user.email })}>
    {user.isEmailVerified
      ? <Link className="auth-submit auth-account-submit" to="/home" replace>{t('nav.feed')}</Link>
      : <VerificationForm key={user.id} userId={user.id} />}
  </AuthLayout>
}

function VerificationForm({ userId }: { userId: string }) {
  const { t } = useTranslation('social')
  const { code, changeCode, error, pending, delivery, seconds, submit } = useEmailVerification(userId)
  return <>
    <form className="auth-form" onSubmit={event => { event.preventDefault(); void submit('verify') }}>
      {delivery === 'failed' && <p className="auth-server-error" role="alert">{t('auth.sendFailed')}</p>}
      {delivery === 'sent' && <p className="auth-password-hint" role="status">{t('auth.codeSent')}</p>}
      {delivery === 'cooldown' && seconds > 0 && <p className="auth-password-hint" role="status">{t('auth.cooldown')}</p>}
      <AuthField id="verify-code" label={t('auth.code')} inputMode="numeric" autoComplete="one-time-code"
        value={code} disabled={!!pending} onChange={event => changeCode(event.target.value)}
        error={error ? t(`auth.${error}`) : undefined} />
      <div className="auth-form-options">
        <button type="button" className="auth-text-button" disabled={!!pending || seconds > 0} onClick={() => void submit('send')}>
          {pending === 'send' ? t('auth.sendingCode') : seconds > 0 ? t('auth.resendIn', { seconds })
            : t(delivery === 'idle' ? 'auth.sendCode' : 'auth.resendCode')}
        </button>
      </div>
      <button className="auth-submit" type="submit" disabled={!!pending} aria-busy={pending === 'verify'}>
        {t(pending === 'verify' ? 'auth.verifying' : 'auth.verify')}
      </button>
    </form>
    <div className="auth-register"><Link className="auth-text-button" to="/home" replace>{t('auth.verifyLater')}</Link></div>
  </>
}
