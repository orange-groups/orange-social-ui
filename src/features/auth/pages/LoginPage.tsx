import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { AuthIcon } from '../components/AuthIcon'
import { LoginForm } from '../components/LoginForm'

export function LoginPage() {
  const { t } = useTranslation('auth')
  const { state } = useLocation()
  return (
    <AuthLayout title={t('login.title')} description={t('login.description')}>
      {state?.passwordChanged === true && <div className="auth-feedback" role="status"><p>{t('changePassword.success')}</p></div>}
      <LoginForm />
      <div className="auth-register">
        <span>{t('login.noAccount')}</span>
        <Link className="auth-text-button" to="/register">{t('login.register')}<AuthIcon name="arrow" /></Link>
        <Link className="auth-text-button" to="/home">{t('openFeed', { ns: 'landing' })}<AuthIcon name="arrow" /></Link>
      </div>
    </AuthLayout>
  )
}
