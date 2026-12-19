import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'

export function ProfileShareLink({ userId }: { userId: string }) {
  const { t } = useTranslation('social')
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const url = new URL(`/profile/${encodeURIComponent(userId)}`, window.location.origin).href

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }

  return <>
    <button type="button" className="profile-btn profile-share-btn" title={t('publicProfile.copyLink')} onClick={() => void copyLink()}>
      <FeedIcon name={status === 'copied' ? 'check' : 'share'} />
      <span>{t('publicProfile.copyLink')}</span>
    </button>
    {status === 'copied' && <p className="profile-feedback profile-share-feedback" role="status">{t('publicProfile.copied')}</p>}
    {status === 'manual' && <label className="profile-share-manual">
      {t('publicProfile.manualCopy')}
      <input type="url" readOnly value={url} onFocus={event => event.currentTarget.select()} />
    </label>}
  </>
}
