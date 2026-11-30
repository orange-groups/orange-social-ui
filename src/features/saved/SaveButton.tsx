import { useTranslation } from 'react-i18next'
import { useSavedPost } from './useSavedPost'
export function SaveButton(props: { postId: string; initialSaved?: boolean }) {
  const { t } = useTranslation('social')
  const { saved, status, toggle, retry } = useSavedPost(props)
  return <>
    <button type="button" disabled={status === 'saving' || saved === undefined} aria-pressed={!!saved} onClick={() => void toggle()}>{t(saved ? 'savedPosts.unsave' : 'savedPosts.save')}</button>
    {status === 'error' && <span role="alert">{t('savedPosts.error')} {saved === undefined && <button type="button" onClick={retry}>{t('personalProfile.retry')}</button>}</span>}
  </>
}
