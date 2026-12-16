import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { createPost } from '../api/posts.api'
import type { PersonalPost } from '../api/posts.api'
import { PostAttachmentPreview } from './PostAttachmentPreview'
import { PostAudience } from './PostAudience'
import './personal-post-composer.css'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const VIDEO_TYPES = ['video/mp4', 'video/webm']
const MIB = 1024 * 1024
const MAX_LENGTH = 5000

export function PersonalPostComposer({ onPublish, showProfileLink = false }: {
  onPublish?: (post: PersonalPost) => void
  showProfileLink?: boolean
}) {
  const { t } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const attachButton = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [content, setContent] = useState('')
  const [privacy, setPrivacy] = useState<PersonalPost['privacy']>('public')
  const [files, setFiles] = useState<{ id: number; file: File }[]>([])
  const [status, setStatus] = useState<'idle' | 'posting' | 'success' | 'invalid' | 'error'>('idle')
  const pending = useRef(false)
  const nextFileId = useRef(0)
  const isPosting = status === 'posting'
  const hasDraft = Boolean(content.trim() || files.length)

  function openComposer(withMedia = false) {
    setStatus('idle')
    setIsOpen(true)
    dialog.current?.showModal()
    editor.current?.focus()
    if (withMedia) picker.current?.click()
  }

  function attach(selection: FileList | null) {
    if (!selection?.length) return
    const selected = Array.from(selection)
    const combined = [...files.map(({ file }) => file), ...selected]
    const images = combined.filter(file => IMAGE_TYPES.includes(file.type))
    const videos = combined.filter(file => VIDEO_TYPES.includes(file.type))
    if (images.length + videos.length !== combined.length || images.length > 4 || videos.length > 1
      || images.some(file => file.size > 5 * MIB) || combined.some(file => !file.size)
      || combined.reduce((bytes, file) => bytes + file.size, 0) > 20 * MIB) {
      setStatus('invalid')
      return
    }
    setFiles([...files, ...selected.map(file => ({ id: nextFileId.current++, file }))])
    setStatus('idle')
  }

  function remove(id: number) {
    setFiles(current => current.filter(item => item.id !== id))
    setStatus('idle')
    attachButton.current?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || !hasDraft) return
    pending.current = true
    setStatus('posting')
    try {
      const post = await createPost(content.trim(), files.map(({ file }) => file), privacy)
      onPublish?.(post)
      setContent('')
      setPrivacy('public')
      setFiles([])
      setStatus('success')
      dialog.current?.close()
    } catch {
      setStatus('error')
    } finally {
      pending.current = false
    }
  }

  if (!user) return null

  return <>
    <div className="feed-card post-launcher">
      <div className="post-launcher-row">
        <MemberAvatar user={user} />
        <button type="button" className="post-launcher-prompt" aria-haspopup="dialog" onClick={() => openComposer()}>
          {hasDraft ? t('ownPosts.resume') : <>
            <span>{t('ownPosts.content')}</span>
            <span>{t('ownPosts.create')}</span>
          </>}
        </button>
        <button type="button" className="feed-icon-button" aria-haspopup="dialog" onClick={() => openComposer(true)}
          aria-label={t('ownPosts.attach')} title={t('ownPosts.attach')}><FeedIcon name="photo" /></button>
      </div>
      <div className="post-launcher-result" role="status">
        {status === 'success' && <>
          <FeedIcon name="check" />{t('ownPosts.posted')}
          {showProfileLink && <Link className="social-text-link" to="/profile">{t('friendFeed.myPosts', { ns: 'home' })}</Link>}
        </>}
      </div>
    </div>
    <dialog className="post-composer-dialog" ref={dialog} aria-labelledby={titleId}
      onCancel={event => { if (pending.current) event.preventDefault() }}
      onClose={() => setIsOpen(false)}
      onClick={event => { if (event.target === event.currentTarget && !pending.current) event.currentTarget.close() }}>
      <form onSubmit={event => void submit(event)}>
        <header>
          <h2 id={titleId}>{t('ownPosts.create')}</h2>
          <button type="button" className="feed-icon-button" aria-label={t('close', { ns: 'home' })}
            disabled={isPosting} onClick={() => dialog.current?.close()}><FeedIcon name="close" /></button>
        </header>
        <div className="post-composer-body">
          <div className="post-composer-author">
            <MemberAvatar user={user} />
            <div>
              <strong>{user.fullName}</strong>
              <PostAudience value={privacy} onChange={setPrivacy} disabled={isPosting} />
            </div>
          </div>
          <textarea ref={editor} value={content} maxLength={MAX_LENGTH} rows={4} disabled={isPosting}
            aria-label={t('ownPosts.content')} placeholder={t('ownPosts.content')}
            onChange={event => setContent(event.target.value)} />
          {isOpen && files.length > 0 && <ul className="post-composer-previews">
            {files.map(({ id, file }) => <PostAttachmentPreview key={id} file={file}
              disabled={isPosting} onRemove={() => remove(id)} />)}
          </ul>}
        </div>
        <footer>
          {(status === 'invalid' || status === 'error') && <p role="alert">
            {t(status === 'invalid' ? 'ownPosts.invalid' : 'ownPosts.publishError')}
          </p>}
          <div className="post-composer-tools">
            <button type="button" ref={attachButton} disabled={isPosting} onClick={() => picker.current?.click()}>
              <FeedIcon name="photo" />{t('ownPosts.attach')}
            </button>
            <input type="file" hidden ref={picker} multiple accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(',')}
              disabled={isPosting} onChange={event => {
                attach(event.currentTarget.files)
                event.currentTarget.value = ''
              }} />
            <span>{content.length} / {MAX_LENGTH}</span>
          </div>
          <button type="submit" className="feed-primary" aria-live="polite" disabled={isPosting || !hasDraft}>
            {t(isPosting ? 'ownPosts.posting' : 'ownPosts.publish')}
          </button>
        </footer>
      </form>
    </dialog>
  </>
}
