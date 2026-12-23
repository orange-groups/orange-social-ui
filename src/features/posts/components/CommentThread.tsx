import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import { useAccountRequest } from '../../../hooks/useAccountRequest'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { usePrivateDraft } from '../../../hooks/usePrivateDraft'
import { ApiError, writeFailure, type WriteFailure } from '../../../lib/api-client'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { createPostComment, deletePostComment, getPostComments, updatePostComment } from '../api/post-comments.api'
import type { PostComment } from '../api/post-comments.api'
import type { PersonalPost } from '../api/posts.api'
import { patchPostSnapshot } from '../post-state'

export function CommentThread({ post, root, onRefresh, onReplyTo, forceOpen }: {
  post: PersonalPost
  root: PostComment
  onRefresh: () => void
  onReplyTo?: (comment: PostComment) => void
  forceOpen?: boolean
}) {
  const { t } = useTranslation('social')
  const [open, setOpen] = usePrivateDraft(`thread-open:${post.id}:${root.id}`, false)
  const [target, setTarget] = useState<PostComment>()
  const handleReply = onReplyTo ?? setTarget
  const load = useCallback((signal: AbortSignal, cursor?: string) => getPostComments(post.id, signal, cursor, root.id), [post.id, root.id])
  useEffect(() => {
    if (forceOpen) setOpen(true)
  }, [forceOpen, setOpen])
  return <li className="comment-thread">
    <CommentRow post={post} comment={root} rootDeleted={root.deleted} onReply={handleReply} onRefresh={onRefresh} />
    {(root.replyCount > 0 || open) && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'threads.hideReplies' : 'threads.showReplies', { count: root.replyCount })}</button>}
    {open && <ReplyList post={post} root={root} load={load} onReply={handleReply} onRefresh={onRefresh} />}
    {!onReplyTo && target && !root.deleted && <ReplyComposer key={target.id} post={post} target={target} onCancel={() => setTarget(undefined)} onSent={() => { setTarget(undefined); setOpen(true); onRefresh() }} />}
  </li>
}

function ReplyList({ post, root, load, onReply, onRefresh }: {
  post: PersonalPost; root: PostComment; load: (signal: AbortSignal, cursor?: string) => ReturnType<typeof getPostComments>; onReply: (comment: PostComment) => void; onRefresh: () => void
}) {
  const { t } = useTranslation('social')
  const list = usePagedResource(`${post.id}:${root.id}:${root.revision}:${root.replyCount}`, load)
  return <div className="comment-replies">
    {list.isLoading && <p role="status">{t('postComments.loading')}</p>}
    {list.hasError && <p role="alert">{t('postComments.loadError')} <button type="button" onClick={list.refresh}>{t('personalProfile.retry')}</button></p>}
    <ul>{list.items.filter(item => !item.deleted).map(comment => <li key={comment.id}><CommentRow post={post} comment={comment} rootDeleted={root.deleted} onReply={onReply} onRefresh={() => { list.refresh(); onRefresh() }} /></li>)}</ul>
    {list.more === 'error' && <p role="alert">{t('postComments.loadError')}</p>}
    {list.cursor && <button type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t('postComments.more')}</button>}
  </div>
}

function CommentRow({ post, comment, rootDeleted, onReply, onRefresh }: { post: PersonalPost; comment: PostComment; rootDeleted: boolean; onReply: (comment: PostComment) => void; onRefresh: () => void }) {
  const { t, i18n } = useTranslation('social')
  const [draft, setDraft] = usePrivateDraft(`edit-comment:${post.id}:${comment.id}`, { text: comment.content ?? '', revision: comment.revision, editing: false })
  const [hidden, setHidden] = usePrivateDraft(`hidden-comment:${post.id}:${comment.id}`, false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'conflict'>('idle')
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const lock = useRef(false), begin = useAccountRequest()
  const conflict = status === 'conflict' || (draft.editing && draft.revision !== comment.revision)

  async function mutate(remove: boolean) {
    if (lock.current) return
    const request = begin(); lock.current = true; setStatus('saving')
    try {
      const result = remove ? await deletePostComment(post.id, comment.id, request.signal) : await updatePostComment(post.id, comment.id, draft.revision, draft.text.trim(), request.signal)
      if (!request.isCurrent() || !request.userId) return
      patchPostSnapshot(post, { commentCount: result.commentCount }, request.userId)
      setDraft({ ...draft, editing: false }); setStatus('idle'); onRefresh()
    } catch (error) {
      if (!request.isCurrent()) return
      setStatus(error instanceof ApiError && error.status === 409 ? 'conflict' : 'error')
    } finally { if (request.isCurrent()) lock.current = false; request.finish() }
  }

  if (comment.deleted || !comment.author) return <p className="feed-muted">{t('threads.deleted')}</p>
  if (hidden) {
    return <div className="comment-row comment-row-hidden" id={`comment-${comment.id}`}>
      <p className="feed-muted">{t('threads.hidden')}</p>
      <button type="button" className="comment-unhide-btn" onClick={() => setHidden(false)}>{t('threads.unhide')}</button>
    </div>
  }

  const authorPath = `/profile/${encodeURIComponent(comment.author.id)}`
  const isPostAuthor = comment.author.id === post.author.id
  return <div className="comment-row" id={`comment-${comment.id}`} data-menu-open={menuOpen || undefined}>
    <div className="comment-body">
      <div className="comment-bubble-row">
        <div className="comment-bubble">
          <Link className="comment-avatar-link" to={authorPath} aria-label={comment.author.fullName}>
            <MemberAvatar user={comment.author} />
          </Link>
          <div className="comment-bubble-content">
            <div className="comment-header">
              <Link className="comment-author" to={authorPath}>{comment.author.fullName}</Link>
              <span className="comment-dot" aria-hidden="true">·</span>
              <time className="comment-time" dateTime={comment.createdAt}>{new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(comment.createdAt))}</time>
              {isPostAuthor && <span className="comment-author-badge">{t('threads.authorBadge')}</span>}
            </div>
            {draft.editing ? <form className="comment-edit-form" onSubmit={event => { event.preventDefault(); void mutate(false) }}>
              <textarea aria-label={t('threads.edit')} maxLength={1000} value={draft.text} disabled={status === 'saving'} onChange={event => setDraft({ ...draft, text: event.target.value })} />
              {conflict && <div role="alert"><p>{t('threads.conflict')}</p><p>{t('postManage.latest')}: {comment.content}</p>
                <button type="button" onClick={onRefresh}>{t('threads.reload')}</button>
                <button type="button" onClick={() => { setDraft({ ...draft, revision: comment.revision }); setStatus('idle') }}>{t('postManage.rebase')}</button></div>}
              <div className="comment-edit-actions">
                <button className="feed-primary" disabled={!draft.text.trim() || status === 'saving' || conflict} type="submit">{t('postManage.save')}</button>
                <button type="button" disabled={status === 'saving'} onClick={() => setDraft({ ...draft, editing: false })}>{t('postManage.cancel')}</button>
              </div>
            </form> : <p className="comment-content">
              {comment.replyTo && <>
                <Link className="comment-mention" to={`/profile/${encodeURIComponent(comment.replyTo.id)}`}>
                  {comment.replyTo.fullName}
                </Link>{' '}
              </>}
              {comment.content}
            </p>}
          </div>
        </div>
        <div className="comment-more"
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
          }}
          onKeyDown={event => {
            if (event.key === 'Escape' && menuOpen) {
              event.preventDefault()
              event.stopPropagation()
              setMenuOpen(false)
              menuTrigger.current?.focus()
            }
          }}>
          <button type="button" ref={menuTrigger} className="comment-more-button"
            aria-label={t('threads.more')} aria-expanded={menuOpen} aria-haspopup="menu"
            onClick={() => setMenuOpen(open => !open)}>
            <FeedIcon name="more" />
          </button>
          {menuOpen && <div className="comment-more-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setHidden(true) }}>
              {t('threads.hide')}
            </button>
            {comment.permissions.canEdit && !draft.editing && <button type="button" role="menuitem" onClick={() => {
              setMenuOpen(false)
              setDraft({ text: comment.content ?? '', revision: comment.revision, editing: true })
            }}>
              {t('threads.edit')}
            </button>}
            {comment.permissions.canDelete && <button type="button" role="menuitem" className="post-danger"
              disabled={status === 'saving'}
              onClick={() => {
                setMenuOpen(false)
                if (window.confirm(t('threads.confirmDelete'))) void mutate(true)
              }}>
              {t('threads.delete')}
            </button>}
          </div>}
        </div>
      </div>
      {(comment.revision > 1 || !rootDeleted) && <div className="comment-meta">
        {!rootDeleted && <button type="button" className="comment-reply-btn" onClick={() => onReply(comment)}>{t('threads.reply')}</button>}
        {comment.revision > 1 && <span>· {t('postManage.edited')}</span>}
      </div>}
      {status === 'error' && <p role="alert">{t('threads.error')}</p>}
    </div>
  </div>
}

function ReplyComposer({ post, target, onCancel, onSent }: { post: PersonalPost; target: PostComment; onCancel: () => void; onSent: () => void }) {
  const { t } = useTranslation('social')
  const [draft, setDraft] = usePrivateDraft(`reply:${post.id}:${target.id}`, '')
  const [status, setStatus] = useState<'idle' | 'sending' | WriteFailure>('idle')
  const pending = useRef(false), requestId = useRef<string | null>(null), begin = useAccountRequest()
  async function send() {
    if (pending.current || !draft.trim()) return
    const request = begin(); pending.current = true; setStatus('sending')
    try {
      const result = await createPostComment(post.id, requestId.current ??= crypto.randomUUID(), draft.trim(), target.id, request.signal)
      if (!request.isCurrent() || !request.userId) return
      patchPostSnapshot(post, { commentCount: result.commentCount }, request.userId); setDraft(''); requestId.current = null; onSent()
    } catch (error) { if (request.isCurrent()) setStatus(writeFailure(error)) }
    finally { if (request.isCurrent()) pending.current = false; request.finish() }
  }
  return <form className="reply-composer" onSubmit={event => { event.preventDefault(); void send() }}>
    <label>{t('threads.replyingTo', { name: target.author?.fullName ?? '' })}<textarea maxLength={1000} value={draft} disabled={status === 'sending'} onChange={event => { setDraft(event.target.value); requestId.current = null }} /></label>
    <button type="submit" className="feed-primary" disabled={!draft.trim() || status === 'sending'}>{t('postComments.send')}</button>
    <button type="button" disabled={status === 'sending'} onClick={onCancel}>{t('postManage.cancel')}</button>
    {status === 'error' && <p role="alert">{t('threads.error')}</p>}
    {typeof status === 'object' && <RateLimitNotice {...status} />}
  </form>
}
