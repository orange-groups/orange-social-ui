import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RateLimitNotice } from '../../../components/common/RateLimitNotice'
import type { PostComment } from '../api/post-comments.api'
import { CommentThread } from './CommentThread'
import type { usePostComments } from '../hooks/usePostComments'

export function PostCommentsPanel({ panelId, comments, hideComposer = false, onReplyTo, forceOpenRootId }: {
  panelId: string
  comments: ReturnType<typeof usePostComments>
  hideComposer?: boolean
  onReplyTo?: (comment: PostComment) => void
  forceOpenRootId?: string | null
}) {
  const { t } = useTranslation('social')
  const { state, draft, changeDraft, sendStatus, send, retry, loadMore, moreStatus } = comments
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null)
  const [expandedRootId, setExpandedRootId] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleReplyTo = onReplyTo ?? ((comment: PostComment) => {
    setReplyTarget(comment)
    requestAnimationFrame(() => textareaRef.current?.focus())
  })
  const openRoot = forceOpenRootId ?? expandedRootId

  async function submitInline() {
    const target = replyTarget
    const sent = await send(target?.id)
    if (sent && target) {
      setExpandedRootId(target.parentId ?? target.id)
      setReplyTarget(null)
    }
  }

  return <section className="post-comments-panel" id={panelId} aria-label={t('postComments.title')}>
    {state.status === 'loading' && <p role="status">{t('postComments.loading')}</p>}
    {state.status === 'error' && <>
      <p role="alert">{t('postComments.loadError')}</p>
      <button className="feed-primary" type="button" onClick={retry}>{t('personalProfile.retry')}</button>
    </>}
    {state.status === 'ready' && <>
      {!hideComposer && <>
        <form onSubmit={event => { event.preventDefault(); void submitInline() }}>
          <div className="post-zoom-composer-field">
            {replyTarget?.author && <span className="post-zoom-reply-chip">
              @{replyTarget.author.fullName}
              <button type="button" aria-label={t('postManage.cancel')} onClick={() => setReplyTarget(null)}>×</button>
            </span>}
            <textarea ref={textareaRef} aria-label={t('postComments.placeholder')} placeholder={t('postComments.placeholder')}
              rows={1} maxLength={1000} value={draft} disabled={sendStatus === 'sending'}
              onChange={event => changeDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Backspace' && !draft && replyTarget) setReplyTarget(null)
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  if (draft.trim() && sendStatus !== 'sending') void submitInline()
                }
              }} />
            <button className="feed-primary post-zoom-send" type="submit" disabled={!draft.trim() || sendStatus === 'sending'}>
              {t(sendStatus === 'sending' ? 'postComments.sending' : 'postComments.send')}
            </button>
          </div>
        </form>
        {sendStatus === 'error' && <p role="alert">{t('postComments.sendError')}</p>}
        {typeof sendStatus === 'object' && <RateLimitNotice {...sendStatus} />}
      </>}
      {state.items.length === 0 && <p>{t('postComments.empty')}</p>}
      {state.items.length > 0 && <ul>{state.items.map(comment => (
        <CommentThread key={comment.id} post={comments.post} root={comment} onRefresh={retry}
          onReplyTo={handleReplyTo} forceOpen={openRoot === comment.id} />
      ))}</ul>}
      {moreStatus === 'error' && <p role="alert">{t('postComments.loadError')}</p>}
      {state.cursor && <button className="feed-primary" type="button" disabled={moreStatus === 'loading'} onClick={() => void loadMore()}>
        {t(moreStatus === 'loading' ? 'postComments.loading' : 'postComments.more')}
      </button>}
    </>}
  </section>
}
