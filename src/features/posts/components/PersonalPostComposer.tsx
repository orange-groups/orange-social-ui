import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { AttachmentEditor } from '../../media/AttachmentEditor'
import { useManagedMedia } from '../../media/useManagedMedia'
import { createManagedPost } from '../api/posts.api'
import type { PersonalPost } from '../api/posts.api'

export function PersonalPostComposer({ onPublish, showProfileLink = false }: { onPublish?: (post: PersonalPost) => void; showProfileLink?: boolean }) {
  const { t } = useTranslation(['social', 'home'])
  const [content, setContent] = useState(''), [privacy, setPrivacy] = useState<PersonalPost['privacy']>('public')
  const [status, setStatus] = useState<'idle' | 'posting' | 'success' | 'error'>('idle')
  const media = useManagedMedia(), begin = useAccountRequest(), pending = useRef(false)
  const attempt = useRef<{ payload: string; id: string } | null>(null)
  async function submit() {
    if (pending.current || (!content.trim() && !media.items.length)) return
    const request = begin(); pending.current = true; setStatus('posting')
    try {
      const { assetIds } = await media.upload(request.signal)
      const payload = JSON.stringify({ content: content.trim(), privacy, assetIds })
      if (attempt.current?.payload !== payload) attempt.current = { payload, id: crypto.randomUUID() }
      const post = await createManagedPost(content.trim(), privacy, assetIds, attempt.current.id, request.signal)
      if (!request.isCurrent()) return
      onPublish?.(post); setContent(''); media.clear(); attempt.current = null; setStatus('success')
    } catch { if (request.isCurrent()) setStatus('error') }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  return <form className="feed-card feed-composer" onSubmit={event => { event.preventDefault(); void submit() }}>
    <textarea value={content} maxLength={5000} rows={2} disabled={status === 'posting'} aria-label={t('ownPosts.content')} placeholder={t('ownPosts.content')} onChange={event => setContent(event.target.value)} />
    <AttachmentEditor media={media} disabled={status === 'posting'} />
    <div className="feed-composer-bottom">
      <select className="feature-field" aria-label={t('postManage.privacy')} value={privacy} disabled={status === 'posting'} onChange={event => setPrivacy(event.target.value as PersonalPost['privacy'])}>{(['public', 'friends', 'only_me'] as const).map(value => <option key={value} value={value}>{t(`ownPosts.${value}`)}</option>)}</select>
      <button className="feed-primary" disabled={status === 'posting' || (!content.trim() && !media.items.length)}>{t(status === 'posting' ? 'ownPosts.posting' : 'ownPosts.publish')}</button>
    </div>
    {status === 'error' && <p className="feed-upload-error" role="alert">{t('ownPosts.publishError')}</p>}
    {status === 'success' && <p role="status">{t('ownPosts.posted')}{showProfileLink && <> <Link to="/profile">{t('friendFeed.myPosts', { ns: 'home' })}</Link></>}</p>}
  </form>
}
