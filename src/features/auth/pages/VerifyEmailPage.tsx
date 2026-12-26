import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { VerificationLinkControls } from '../components/VerificationLinkControls'
import { useSession } from '../session.store'

export function VerifyEmailPage() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  if (!user) return null
  return <AuthLayout title={t(user.isEmailVerified ? 'auth.verified' : 'auth.verifyTitle')}
    description={t(user.isEmailVerified ? 'auth.verifiedDescription' : 'auth.verifyDescription', { email: user.email })}>
    {user.isEmailVerified
      ? <Link className="auth-submit auth-account-submit" to="/home" replace>{t('nav.feed')}</Link>
      : <>
          <VerificationLinkControls key={user.id} userId={user.id} />
          <div className="auth-register"><Link className="auth-text-button" to="/home" replace>{t('auth.verifyLater')}</Link></div>
        </>}
  </AuthLayout>
}
