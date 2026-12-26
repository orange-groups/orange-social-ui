import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { useConfirmEmail } from '../hooks/useEmailVerification'
import { useSession } from '../session.store'

export function ConfirmEmailPage() {
  const { hash } = useLocation()
  const token = new URLSearchParams(hash.slice(1)).get('token') ?? ''
  return <Confirmation key={token} token={token} />
}

function Confirmation({ token }: { token: string }) {
  const { t } = useTranslation('social')
  const { user } = useSession()
  const { status, confirm } = useConfirmEmail(token)
  const verified = status === 'verified'
  const rejected = status === 'rejected'
  return <AuthLayout title={t(verified ? 'auth.verified' : 'auth.verifyTitle')}
    description={t(verified ? 'auth.linkVerified' : rejected ? 'auth.linkRejected' : 'auth.confirmLink')}>
    {status === 'failed' && <p className="auth-server-error" role="alert">{t('auth.verifyFailed')}</p>}
    {verified || rejected
      ? <Link className="auth-submit auth-account-submit" replace to={!user ? '/login' : verified ? '/home' : '/settings?tab=email'}>
          {t(!user ? 'auth.goLogin' : verified ? 'nav.feed' : 'nav.settings')}
        </Link>
      : <button className="auth-submit auth-account-submit" type="button" disabled={status === 'pending'}
          onClick={() => void confirm()}>{t(status === 'pending' ? 'auth.verifying' : 'auth.verifyTitle')}</button>}
  </AuthLayout>
}
