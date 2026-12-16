import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { PersonalPost } from '../api/posts.api'
import { usePostManagement } from '../hooks/usePostManagement'
import { PostAudience } from './PostAudience'
import './personal-post-composer.css'

type Props = { post: PersonalPost; onChange: (id: string, post: PersonalPost | null) => void }
type Action = 'edit' | 'delete'

export function PostOptions({ post, onChange }: Props) {
  const { t } = useTranslation('social')
  const [isOpen, setOpen] = useState(false)
  const [action, setAction] = useState<Action>()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (isOpen) menu.current?.scrollIntoView({ block: 'nearest' })
  }, [isOpen])

  function choose(next?: Action) {
    trigger.current?.focus()
    setOpen(false)
    setAction(next)
  }

  return <>
    <div className="post-options" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onKeyDown={event => { if (event.key === 'Escape') choose() }}>
      <button className="feed-icon-button" type="button" ref={trigger} aria-label={t('postOptions.title')}
        aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><FeedIcon name="more" /></button>
      {isOpen && <div className="post-options-list" ref={menu}>
        {post.permissions.canEdit && <button type="button" onClick={() => choose('edit')}>
          <FeedIcon name="edit" />{t('postOptions.edit')}
        </button>}
        {post.permissions.canDelete && <button type="button" className="post-danger" onClick={() => choose('delete')}>
          <FeedIcon name="trash" />{t('postOptions.delete')}
        </button>}
      </div>}
    </div>
    {action && <ManagePostDialog post={post} action={action} onChange={onChange} close={() => choose()} />}
  </>
}

function ManagePostDialog({ action, post, onChange, close }: Props & { action: Action; close: () => void }) {
  const { t } = useTranslation('social')
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const { content, setContent, privacy, setPrivacy, status, submit, canSave } = usePostManagement(post, onChange)
  const isPending = status === 'pending'
  const isEditing = action === 'edit'

  useEffect(() => { dialog.current?.showModal() }, [])

  return <dialog className="post-composer-dialog manage-post" aria-labelledby={title} ref={dialog}
    onCancel={event => { if (isPending) event.preventDefault() }} onClose={close}>
    <form onSubmit={event => {
      event.preventDefault()
      void submit(action).then(done => { if (done) dialog.current?.close() })
    }}>
      <header><h2 id={title}>{t(isEditing ? 'postOptions.edit' : 'postOptions.delete')}</h2></header>
      <div className="post-composer-body">
        {isEditing ? <>
          <PostAudience value={privacy} onChange={setPrivacy} disabled={isPending} />
          <textarea aria-label={t('ownPosts.content')} value={content} rows={5} maxLength={5000}
            disabled={isPending} onChange={event => setContent(event.target.value)} />
          {post.media.length > 0 && <small>{t('postOptions.keepMedia')}</small>}
        </> : t('postOptions.confirm')}
        {status === 'error' && <p role="alert">{t('postOptions.error')}</p>}
      </div>
      <footer>
        <button type="button" disabled={isPending} onClick={() => dialog.current?.close()}>{t('profileEditor.cancel')}</button>
        <button type="submit" disabled={isPending || (isEditing && !canSave)} className={isEditing ? 'feed-primary' : 'post-danger'}>
          {t(isPending ? 'postOptions.pending' : isEditing ? 'profile.save' : 'postOptions.delete')}
        </button>
      </footer>
    </form>
  </dialog>
}
