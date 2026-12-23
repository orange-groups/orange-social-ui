import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import type { PersonalPost } from '../api/posts.api'
import { usePostManagement } from '../hooks/usePostManagement'
import { PostEditor } from './PostEditor'
import './personal-post-composer.css'

type Action = 'edit' | 'delete'

export function PostOptions({ post, onHideRecommendation, isHidingRecommendation }: {
  post: PersonalPost
  onHideRecommendation?: () => void
  isHidingRecommendation?: boolean
}) {
  const { t } = useTranslation('social')
  const [isOpen, setOpen] = useState(false)
  const [action, setAction] = useState<Action>()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const management = usePostManagement(post)

  useLayoutEffect(() => {
    if (isOpen) menu.current?.scrollIntoView({ block: 'nearest' })
  }, [isOpen])

  function choose(next?: Action) {
    trigger.current?.focus()
    setOpen(false)
    setAction(next)
    if (next === 'edit') void management.open()
  }

  return <>
    <div className="post-options" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onKeyDown={event => {
      if (event.key === 'Escape' && isOpen) {
        event.preventDefault()
        event.stopPropagation()
        choose()
      }
    }}>
      <button className="feed-icon-button" type="button" ref={trigger} aria-label={t('postOptions.title')}
        disabled={management.status === 'loading'} aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><FeedIcon name="more" /></button>
      {isOpen && <div className="post-options-list" ref={menu}>
        {post.permissions.canEdit && <button type="button" onClick={() => choose('edit')}>
          <FeedIcon name="edit" />{t('postOptions.edit')}
        </button>}
        {post.permissions.canDelete && <button type="button" className="post-danger" onClick={() => choose('delete')}>
          <FeedIcon name="trash" />{t('postOptions.delete')}
        </button>}
        {onHideRecommendation && <button type="button" disabled={Boolean(isHidingRecommendation)} onClick={() => {
          choose()
          onHideRecommendation()
        }}>
          <FeedIcon name="minimize" />{t('recommended.hide')}
        </button>}
      </div>}
    </div>
    {management.status === 'loading' && <span role="status">{t('personalProfile.loading')}</span>}
    {action === 'edit' && !management.editor && management.status === 'error' && <span role="alert">{t('postManage.error')}</span>}
    {management.editor && <PostEditor post={management.editor} latest={management.latest}
      status={management.status} onSave={management.save} onCancel={management.close} />}
    {action === 'delete' && <DeletePostDialog management={management} close={() => { management.close(); choose() }} />}
  </>
}

function DeletePostDialog({ management, close }: {
  management: ReturnType<typeof usePostManagement>; close: () => void
}) {
  const { t } = useTranslation('social')
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const { status, remove } = management
  const isPending = status === 'saving'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog className="post-composer-dialog manage-post" aria-labelledby={title} ref={dialog}
    onCancel={event => { event.preventDefault(); if (!isPending) close() }}>
    <header><h2 id={title}>{t('postOptions.delete')}</h2></header>
    <div className="post-composer-body">
      {t('postOptions.confirm')}
      {status === 'error' && <p role="alert">{t('postOptions.error')}</p>}
    </div>
    <footer>
      <button type="button" disabled={isPending} onClick={close}>{t('profileEditor.cancel')}</button>
      <button type="button" disabled={isPending} className="post-danger" onClick={() => void remove()}>
        {t(isPending ? 'postOptions.pending' : 'postOptions.delete')}
      </button>
    </footer>
  </dialog>
}
