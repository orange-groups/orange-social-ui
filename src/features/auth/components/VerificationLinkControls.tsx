import { useTranslation } from 'react-i18next'
import { useEmailVerification } from '../hooks/useEmailVerification'

export function VerificationLinkControls({ userId, inline = false }: { userId: string; inline?: boolean }) {
  const { t } = useTranslation('social')
  const { pending, delivery, seconds, send } = useEmailVerification(userId)
  return <>
    {delivery === 'failed' && <p className={inline ? 'profile-feedback' : 'auth-server-error'} role="alert">{t('auth.sendFailed')}</p>}
    {delivery === 'sent' && <p role="status">{t('auth.linkSent')}</p>}
    {delivery === 'cooldown' && seconds > 0 && <p role="status">{t('auth.cooldown')}</p>}
    <button type="button" className={inline ? 'feed-primary' : 'auth-submit auth-account-submit'}
      disabled={pending || seconds > 0} aria-busy={pending} onClick={() => void send()}>
      {pending ? t('auth.sendingLink') : seconds > 0 ? t('auth.resendIn', { seconds })
        : t(delivery === 'idle' ? 'auth.sendLink' : 'auth.resendLink')}
    </button>
  </>
}
