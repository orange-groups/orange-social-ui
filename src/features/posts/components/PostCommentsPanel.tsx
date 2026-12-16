import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import type { PostComment } from '../api/post-comments.api'
import type { usePostComments } from '../hooks/usePostComments'

type Comments = ReturnType<typeof usePostComments>

export function PostCommentsPanel({ panelId, comments }: { panelId: string; comments: Comments }) {
  const { t } = useTranslation('social')
  const { state, retry } = comments
  return <section className="post-comments-panel" id={panelId} aria-label={t('postComments.title')}>
    {state.status === 'loading' && <p role="status">{t('postComments.loading')}</p>}
    {state.status === 'error' && <>
      <p role="alert">{t('postComments.loadError')}</p>
      <button className="feed-primary" type="button" onClick={retry}>{t('personalProfile.retry')}</button>
    </>}
    {state.status === 'ready' && <>
      {!comments.editor && <CommentForm comments={comments} />}
      {state.items.length === 0 && <p>{t('postComments.empty')}</p>}
      <ul>{state.items.map(comment =>
        <CommentRow key={comment.id} comment={comment} comments={comments} />)}</ul>
      <ThreadPager comments={comments} />
    </>}
  </section>
}

function CommentForm({ comments }: { comments: Comments }) {
  const { t } = useTranslation(['social', 'home'])
  const { editor, draft, changeDraft, sendStatus, send, start, threads } = comments
  const form = useRef<HTMLFormElement>(null)
  const isSending = sendStatus === 'sending'
  const isDeleting = editor?.action === 'delete'
  const isEditing = editor?.action === 'edit'
  const replyThread = editor?.action === 'reply' ? threads[editor.target.id] : undefined
  const text = editor?.text ?? draft
  const label = editor?.action === 'reply'
    ? t('replyingTo', { ns: 'home', name: editor.target.author.fullName })
    : t(isEditing ? 'thread.edit' : 'postComments.placeholder')
  const isInline = Boolean(editor)
  useEffect(() => {
    if (isInline) form.current?.querySelector<HTMLElement>('textarea,button')?.focus()
  }, [isInline, editor?.action])

  return <form ref={form} className="comment-editor" onSubmit={event => { event.preventDefault(); void send() }}>
    {isDeleting ? <strong>{t('thread.confirm')}</strong> : <>
      {editor && <strong>{label}</strong>}
      <textarea aria-label={label} placeholder={t('postComments.placeholder')} rows={2}
        maxLength={1000} value={text} disabled={isSending} onChange={event => changeDraft(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape' && editor) start() }} />
    </>}
    {editor && <button type="button" disabled={isSending} onClick={() => start()}>{t('profileEditor.cancel')}</button>}
    <button className="feed-primary" type="submit" disabled={isSending || (!isDeleting && !text.trim())
      || (isEditing && text.trim() === editor.target.content) || (replyThread && replyThread.status !== 'ready')}>
      {t(isSending ? 'postOptions.pending' : isDeleting ? 'thread.delete' : isEditing ? 'profile.save' : 'postComments.send')}
    </button>
    {sendStatus === 'error' && <p role="alert">{t(editor ? 'thread.error' : 'postComments.sendError')}</p>}
  </form>
}

function CommentRow({ comment, comments }: { comment: PostComment; comments: Comments }) {
  const { t, i18n } = useTranslation(['social', 'home'])
  const { user } = useSession()
  const [expanded, setExpanded] = useState(false)
  const { editor, start, loadMore, threads } = comments
  const isActive = editor?.target.id === comment.id
  const isRoot = !comment.parentId
  const replies = threads[comment.id]
  const isBusy = comments.sendStatus === 'sending'
  const isOwn = user?.id === comment.author.id
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  const isOpen = expanded || (isActive && editor.action === 'reply') || editor?.target.parentId === comment.id
  return <li className="feed-person">
    {!comment.deleted && <MemberAvatar user={comment.author} />}
    <div className="post-thread">
      {comment.deleted ? <em>{t('thread.deleted')}</em> : <>
        <div className="post-comment-body">
          <Link to={isOwn ? '/profile' : `/profile/${encodeURIComponent(comment.author.id)}`}>{comment.author.fullName}</Link>
          <p>{comment.content}</p>
        </div>
        <small>
          <time dateTime={comment.createdAt}>{date.format(new Date(comment.createdAt))}</time>
          {comment.updatedAt > comment.createdAt && <span>{t('postOptions.edited')}</span>}
          {!editor && <>
            {isRoot && <button type="button" disabled={isBusy} onClick={() => {
              setExpanded(true)
              start('reply', comment)
            }}>{t('reply', { ns: 'home' })}</button>}
            {isOwn && <>
              <button type="button" disabled={isBusy} onClick={() => start('edit', comment)}>{t('thread.edit')}</button>
              <button type="button" disabled={isBusy} onClick={() => start('delete', comment)}>{t('thread.delete')}</button>
            </>}
          </>}
        </small>
      </>}
      {isActive && <CommentForm comments={comments} />}
      {isRoot && comment.replyCount > 0 && <>
        <button type="button" className="thread-toggle" aria-expanded={isOpen}
          disabled={isBusy || isActive || editor?.target.parentId === comment.id}
          onClick={() => {
            if (!isOpen && !replies) void loadMore(comment.id)
            setExpanded(!isOpen)
          }}>
          {isOpen ? t('thread.hide') : t('thread.show', { count: comment.replyCount })}
        </button>
        {isOpen && <div className="post-replies">
          {replies?.items.length > 0 && <ul>{replies.items.map(reply =>
            <CommentRow key={reply.id} comment={reply} comments={comments} />)}</ul>}
          <ThreadPager comments={comments} parentId={comment.id} />
        </div>}
      </>}
    </div>
  </li>
}

function ThreadPager({ comments, parentId }: { comments: Comments; parentId?: string }) {
  const { t } = useTranslation('social')
  const thread = parentId ? comments.threads[parentId] : comments.state
  if (!thread || thread.status === 'loading') return <p role="status">{t('postComments.loading')}</p>
  const hasError = thread.status === 'error' || thread.more === 'error'
  return <>
    {hasError && <p role="alert">{t('postComments.loadError')}</p>}
    {(hasError || thread.cursor) && <button className="thread-toggle" type="button"
      disabled={thread.more === 'loading' || comments.sendStatus === 'sending'} onClick={() => void comments.loadMore(parentId)}>
      {t(hasError ? 'personalProfile.retry' : thread.more === 'loading' ? 'postComments.loading' : parentId ? 'thread.more' : 'postComments.more')}
    </button>}
  </>
}
