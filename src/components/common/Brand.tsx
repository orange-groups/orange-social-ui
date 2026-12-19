import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export function Brand({ to = '/', className = '' }: { to?: string; className?: string }) {
  const { t } = useTranslation('common')
  return (
    <Link className={`orange-brand ${className}`} to={to} aria-label={t('brandHome')}>
      <svg width="36" height="40" viewBox="0 0 36 40" fill="none" aria-hidden="true">
        <path d="M17 8C18 2 23 0 31 1c-2 6-7 9-14 7Z" fill="#579247" />
        <circle cx="17" cy="24" r="16" fill="currentColor" />
        <path d="M7 22c.5-3.5 3-6.5 6-7" stroke="white" strokeWidth="2.7" strokeLinecap="round" />
      </svg>
      <span>{t('wordmark')}</span>
    </Link>
  )
}
