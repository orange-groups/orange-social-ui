import { useManagedMedia } from '../../media/useManagedMedia'
import { AttachmentEditor } from '../../media/AttachmentEditor'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PersonalPost, PostPatch } from '../api/posts.api'

export function PostEditor({ post, latest, status, onSave, onCancel }: {
  post: PersonalPost; latest?: PersonalPost; status: string; onSave: (patch: PostPatch) => Promise<void>; onCancel: () => void
}) {
  const { t } = useTranslation('social')
  const [content, setContent] = useState(post.content ?? '')
  const [privacy, setPrivacy] = useState(post.privacy)
  const [revision, setRevision] = useState(post.revision)
  const media = useManagedMedia(post.media)
  const begin = useAccountRequest()
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(false)
  async function save() {
    if (uploading) return
    const request = begin(); setUploading(true); setUploadError(false)
    try { const selection = await media.upload(request.signal); if (request.isCurrent()) await onSave({ content, privacy, revision, ...selection }) }
    catch { if (request.isCurrent()) setUploadError(true) }
    finally { if (request.isCurrent()) setUploading(false); request.finish() }
  }
  const saving = uploading || status === 'saving'
  return <form className="post-editor" onSubmit={event => { event.preventDefault(); void save() }}>
    <label>{t('postManage.content')}<textarea value={content} rows={4} maxLength={5000} disabled={saving} onChange={event => setContent(event.target.value)} /></label>
    <label>{t('postManage.privacy')}<select value={privacy} disabled={saving} onChange={event => setPrivacy(event.target.value as PersonalPost['privacy'])}>
      {(['public', 'friends', 'only_me'] as const).map(value => <option key={value} value={value}>{t(`ownPosts.${value}`)}</option>)}
    </select></label>
    <AttachmentEditor media={media} disabled={saving} />
    {uploadError && <p role="alert">{t('postManage.error')}</p>}
    {status === 'conflict' && <div role="alert"><p>{t('postManage.conflict')}</p>{latest && <>
      <p>{t('postManage.latest')}: {latest.content}</p><p>{t(`ownPosts.${latest.privacy}`)}</p>
      <button type="button" onClick={() => setRevision(latest.revision)}>{t('postManage.rebase')}</button>
    </>}</div>}
    {status === 'error' && <p role="alert">{t('postManage.error')}</p>}
    <div className="post-interaction-actions"><button type="submit" className="feed-primary" disabled={saving || (!content.trim() && !media.items.length) || (status === 'conflict' && revision !== latest?.revision)}>{t(saving ? 'postManage.saving' : 'postManage.save')}</button>
      <button type="button" disabled={saving} onClick={() => { void media.cancel(); onCancel() }}>{t('postManage.cancel')}</button></div>
  </form>
}
