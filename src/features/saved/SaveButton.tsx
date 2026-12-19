import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../feed/components/FeedIcon'
import { useSavedPost } from './useSavedPost'
export function SaveButton(props: { postId: string; initialSaved?: boolean; icon?: boolean; onUnsave?: (id: string) => void }) {
  const { t } = useTranslation('social')
  const { saved, status, toggle, retry } = useSavedPost(props)
  const label = t(saved ? 'savedPosts.unsave' : 'savedPosts.save')
  return <>
    <button type="button" className={props.icon ? 'feed-icon-button feed-save' : 'feature-control'}
      aria-label={label} title={label} disabled={status === 'saving' || saved === undefined} aria-pressed={!!saved}
      onClick={async () => { if (await toggle() === false) props.onUnsave?.(props.postId) }}>
      {props.icon ? <FeedIcon name="save" /> : label}
    </button>
    {status === 'error' && <span role="alert">{t('savedPosts.error')} {saved === undefined && <button type="button" onClick={retry}>{t('personalProfile.retry')}</button>}</span>}
  </>
}
