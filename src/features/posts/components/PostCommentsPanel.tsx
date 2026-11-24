import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { usePostComments } from '../hooks/usePostComments'

export function PostCommentsPanel({ panelId, comments }: { panelId: string; comments: ReturnType<typeof usePostComments> }) {
  const { t, i18n } = useTranslation('social')
  const { state, draft, changeDraft, sendStatus, send, retry, loadMore, moreStatus } = comments
  const format = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return <section className="post-comments-panel" id={panelId} aria-label={t('postComments.title')}>
    {state.status === 'loading' && <p role="status">{t('postComments.loading')}</p>}
    {state.status === 'error' && <>
      <p role="alert">{t('postComments.loadError')}</p>
      <button className="feed-primary" type="button" onClick={retry}>{t('personalProfile.retry')}</button>
    </>}
    {state.status === 'ready' && <>
      <form onSubmit={event => { event.preventDefault(); void send() }}>
        <textarea aria-label={t('postComments.placeholder')} placeholder={t('postComments.placeholder')}
          rows={2} maxLength={1000} value={draft} disabled={sendStatus === 'sending'}
          onChange={event => changeDraft(event.target.value)} />
        <button className="feed-primary" type="submit" disabled={!draft.trim() || sendStatus === 'sending'}>
          {t(sendStatus === 'sending' ? 'postComments.sending' : 'postComments.send')}
        </button>
      </form>
      {sendStatus === 'error' && <p role="alert">{t('postComments.sendError')}</p>}
      {state.items.length === 0 && <p>{t('postComments.empty')}</p>}
      {state.items.length > 0 && <ul>{state.items.map(comment => <li key={comment.id}>
        <div className="feed-person">
          {comment.author.avatarUrl
            ? <img className="feed-avatar" src={comment.author.avatarUrl} alt="" loading="lazy" />
            : <span className="feed-avatar feed-self" aria-hidden="true">{comment.author.fullName.charAt(0).toUpperCase()}</span>}
          <div><Link to={`/profile/${encodeURIComponent(comment.author.id)}`}>{comment.author.fullName}</Link>
            <small><time dateTime={comment.createdAt}>{format.format(new Date(comment.createdAt))}</time></small></div>
        </div>
        <p>{comment.content}</p>
      </li>)}</ul>}
      {moreStatus === 'error' && <p role="alert">{t('postComments.loadError')}</p>}
      {state.cursor && <button className="feed-primary" type="button" disabled={moreStatus === 'loading'} onClick={() => void loadMore()}>
        {t(moreStatus === 'loading' ? 'postComments.loading' : 'postComments.more')}
      </button>}
    </>}
  </section>
}
