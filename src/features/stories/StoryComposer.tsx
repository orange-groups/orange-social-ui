import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { AttachmentEditor } from '../media/AttachmentEditor'
import { useManagedMedia } from '../media/useManagedMedia'
import { createStory } from './stories.api'
import type { Story } from './stories.api'
export function StoryComposer({ onClose, onCreated }: { onClose: () => void; onCreated: (story: Story) => void }) {
  const { t } = useTranslation('social'), begin = useAccountRequest(), media = useManagedMedia([], 'story')
  const [caption, setCaption] = useState(''), [audience, setAudience] = useState<Story['audience']>('friends')
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle'), pending = useRef(false)
  const retry = useRef<{ payload: string; id: string } | null>(null)
  async function save() {
    if (pending.current || media.items.length !== 1) return
    const request = begin(); pending.current = true; setStatus('saving')
    try {
      const { assetIds } = await media.upload(request.signal)
      const payload = JSON.stringify({ assetId: assetIds[0], caption, audience })
      if (retry.current?.payload !== payload) retry.current = { payload, id: crypto.randomUUID() }
      const item = await createStory(assetIds[0], caption.trim(), audience, retry.current.id, request.signal)
      if (request.isCurrent()) { media.clear(); onCreated(item) }
    } catch { if (request.isCurrent()) setStatus('error') }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  return <form className="feed-card story-composer" onSubmit={event => { event.preventDefault(); void save() }}>
    <h2>{t('stories.create')}</h2><AttachmentEditor media={media} disabled={status === 'saving'} />
    <label>{t('stories.caption')}<textarea className="feature-field" value={caption} maxLength={500} disabled={status === 'saving'} onChange={event => setCaption(event.target.value)} /></label>
    <label>{t('stories.audience')}<select className="feature-field" value={audience} disabled={status === 'saving'} onChange={event => setAudience(event.target.value as Story['audience'])}><option value="friends">{t('ownPosts.friends')}</option><option value="only_me">{t('ownPosts.only_me')}</option></select></label>
    <p>{t('stories.lifetime')}</p>
    {status === 'error' && <p role="alert">{t('stories.createError')}</p>}
    <button type="submit" className="feature-control feed-primary" disabled={status === 'saving' || media.items.length !== 1}>{t(status === 'saving' ? 'ownPosts.posting' : 'stories.publish')}</button>
    <button className="feature-control" type="button" disabled={status === 'saving'} onClick={() => { void media.cancel().finally(onClose) }}>{t('postManage.cancel')}</button>
  </form>
}
