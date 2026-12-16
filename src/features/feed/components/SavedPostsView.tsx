import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { useSession } from '../../auth'
import { PostMedia, useSavedList } from '../../posts'
import type { PersonalPost } from '../../posts'
import { FeedIcon } from './FeedIcon'
import './saved-posts.css'

type MediaFilter = 'all' | 'media' | 'text'

const PRIVACY_ICONS = { public: 'globe', friends: 'friends', only_me: 'profile' } as const

function formatPostDate(createdAt: string, formatter: Intl.DateTimeFormat) {
  const parsed = new Date(createdAt)
  return Number.isNaN(parsed.getTime()) ? '' : formatter.format(parsed)
}

export function SavedPostsView({ initialQuery }: { initialQuery: string }) {
  const { t, i18n } = useTranslation(['home', 'activity', 'social'])
  const { user } = useSession()
  const { posts, toggleSaved, status, retry } = useSavedList()
  const [query, setQuery] = useState(initialQuery)
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all')
  const [removedPost, setRemovedPost] = useState<PersonalPost | null>(null)
  const searchInputId = useId()

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  const normalizedQuery = query.trim().toLocaleLowerCase()

  const visiblePosts = posts.filter(post => {
    if (mediaFilter === 'media' && post.media.length === 0) return false
    if (mediaFilter === 'text' && post.media.length > 0) return false
    if (!normalizedQuery) return true
    const searchable = `${post.author.fullName} ${post.content ?? ''}`.toLocaleLowerCase()
    return searchable.includes(normalizedQuery)
  })

  const hasActiveFilter = normalizedQuery.length > 0 || mediaFilter !== 'all'

  function handleRemove(post: PersonalPost) {
    toggleSaved(post.id)
    setRemovedPost(post)
  }

  function handleUndo() {
    if (!removedPost) return
    toggleSaved(removedPost.id)
    setRemovedPost(null)
  }

  function handleResetFilters() {
    setQuery('')
    setMediaFilter('all')
  }

  return <section className="saved-page">
    <div className="feed-card saved-header-card">
      <div className="saved-header-top">
        <div className="saved-header-title">
          <h2>{t('saved')}</h2>
          {status === 'ready' && <span className="saved-count-badge">
            {t('saved.count', { ns: 'activity', count: posts.length })}
          </span>}
        </div>
      </div>

      <div className="saved-preview-banner" role="note">
        <span className="saved-preview-badge">{t('saved.previewBadge', { ns: 'activity' })}</span>
        <p>{t('saved.previewNotice', { ns: 'activity' })}</p>
      </div>

      {posts.length > 0 && <div className="saved-toolbar">
        <label className="sr-only" htmlFor={searchInputId}>{t('saved.searchLabel', { ns: 'activity' })}</label>
        <div className="saved-search-field">
          <FeedIcon name="search" />
          <input
            id={searchInputId}
            type="search"
            value={query}
            placeholder={t('saved.searchPlaceholder', { ns: 'activity' })}
            onChange={event => setQuery(event.target.value)}
          />
          {query && <button
            type="button"
            className="saved-search-clear"
            aria-label={t('clearSearch')}
            onClick={() => setQuery('')}
          >
            <FeedIcon name="close" />
          </button>}
        </div>

        <div className="saved-toolbar-row">
          <div className="saved-filters" role="group" aria-label={t('saved.filterLabel', { ns: 'activity' })}>
            <button type="button" className="saved-filter-btn" aria-pressed={mediaFilter === 'all'} onClick={() => setMediaFilter('all')}>
              {t('saved.filterAll', { ns: 'activity' })}
            </button>
            <button type="button" className="saved-filter-btn" aria-pressed={mediaFilter === 'media'} onClick={() => setMediaFilter('media')}>
              {t('saved.filterMedia', { ns: 'activity' })}
            </button>
            <button type="button" className="saved-filter-btn" aria-pressed={mediaFilter === 'text'} onClick={() => setMediaFilter('text')}>
              {t('saved.filterText', { ns: 'activity' })}
            </button>
          </div>
          {hasActiveFilter && <p className="saved-showing" role="status">
            {t('saved.showingCount', { ns: 'activity', shown: visiblePosts.length, total: posts.length })}
          </p>}
        </div>
      </div>}
    </div>

    {removedPost && <div className="saved-undo" role="status">
      <span>{t('saved.removedNotice', { ns: 'activity' })}</span>
      <button type="button" className="saved-toast-undo" onClick={handleUndo}>
        {t('saved.undo', { ns: 'activity' })}
      </button>
      <button type="button" className="feed-icon-button" aria-label={t('close')} onClick={() => setRemovedPost(null)}>
        <FeedIcon name="close" />
      </button>
    </div>}

    {status === 'loading' && <p role="status" className="feed-card feed-empty">{t('ownPosts.loading', { ns: 'social' })}</p>}
    {status === 'error' && <div className="feed-card feed-empty">
      <p role="alert">{t('ownPosts.loadError', { ns: 'social' })}</p>
      <button type="button" className="feed-primary" onClick={retry}>{t('friendFeed.retry')}</button>
    </div>}
    {status === 'ready' && posts.length === 0 && <div className="feed-card feed-empty">
      <FeedIcon name="save" />
      <h3>{t('saved.emptyTitle', { ns: 'activity' })}</h3>
      <p>{t('saved.emptyHint', { ns: 'activity' })}</p>
      <Link className="feed-primary" to="/home">{t('openHome')}</Link>
    </div>}

    {posts.length > 0 && visiblePosts.length === 0 && <div className="feed-card feed-empty">
      <FeedIcon name="search" />
      <h3>{t('saved.noMatchTitle', { ns: 'activity' })}</h3>
      <p>{t('saved.noMatchHint', { ns: 'activity' })}</p>
      <button type="button" className="feed-primary" onClick={handleResetFilters}>
        {t('saved.resetFilters', { ns: 'activity' })}
      </button>
    </div>}

    {visiblePosts.length > 0 && <div className="saved-list">
      {visiblePosts.map(post => {
        const formattedDate = formatPostDate(post.createdAt, dateFormatter)
        return <article key={post.id} className="feed-card saved-card">
          <header className="saved-card-header">
            <div className="saved-card-author">
              <MemberAvatar user={post.author} />
              <div className="saved-card-author-meta">
                <Link className="saved-card-author-name" to={user?.id === post.author.id ? '/profile' : `/profile/${encodeURIComponent(post.author.id)}`}>
                  {post.author.fullName}
                </Link>
                <div className="saved-card-submeta">
                  {formattedDate && <time dateTime={post.createdAt}>{formattedDate}</time>}
                  <span className="saved-card-privacy">
                    <FeedIcon name={PRIVACY_ICONS[post.privacy]} />
                    {t(`ownPosts.${post.privacy}`, { ns: 'social' })}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="saved-remove-btn"
              aria-label={t('saved.removeAria', { ns: 'activity', name: post.author.fullName })}
              onClick={() => handleRemove(post)}
            >
              <FeedIcon name="save" />
              <span>{t('unsave')}</span>
            </button>
          </header>

          {post.content && <p className="saved-card-copy">{post.content}</p>}

          <PostMedia media={post.media} saved />

          <footer className="saved-card-footer">
            <Link className="saved-open-link" to={`/posts/${encodeURIComponent(post.id)}`}>
              <span>{t('saved.viewPost', { ns: 'activity' })}</span>
              <FeedIcon name="arrow" />
            </Link>
          </footer>
        </article>
      })}
    </div>}
  </section>
}
