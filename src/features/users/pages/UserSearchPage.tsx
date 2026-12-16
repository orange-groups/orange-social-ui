import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { MemberAvatar } from '../../../components/common/MemberAvatar'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { FriendRequestActions } from '../../friends'
import { UserSearchBar } from '../components/UserSearchBar'
import { useUserSearch } from '../hooks/useUserSearch'
import { isValidUserQuery, normalizeUserQuery } from '../user-search-query'
import '../user-search.css'

export function UserSearchPage() {
  const { t } = useTranslation(['home', 'people'])
  const [params] = useSearchParams()
  const rawQuery = (params.get('q') ?? '').trim()
  const query = normalizeUserQuery(rawQuery)
  const hasValidQuery = isValidUserQuery(query)
  usePageTitle(t('peopleSearch.title', { ns: 'home' }))

  return <div className="people-page">
    <header className="people-page-header">
      <h1>{hasValidQuery
        ? t('peopleSearch.resultsFor', { ns: 'home', query })
        : t('peopleSearch.title', { ns: 'home' })}</h1>
      <p>{t('search.subtitle', { ns: 'people' })}</p>
      <div className="user-search-page-bar">
        <UserSearchBar key={query} initialQuery={query} />
      </div>
    </header>

    {hasValidQuery
      ? <UserSearchResults key={query} query={query} />
      : <section className="people-section-card">
        <div className="people-state-box" role="status">
          <span className="people-state-icon" aria-hidden="true"><FeedIcon name="search" /></span>
          <p className="people-state-title">{t('search.promptTitle', { ns: 'people' })}</p>
          <p className="people-state-hint">
            {rawQuery ? t('peopleSearch.invalid', { ns: 'home' }) : t('search.promptHint', { ns: 'people' })}
          </p>
        </div>
      </section>}
  </div>
}

function UserSearchResults({ query }: { query: string }) {
  const { t } = useTranslation(['home', 'social', 'people'])
  const { state, retry, loadMore, moreStatus, updateRelationship } = useUserSearch(query)

  if (state.status === 'loading') {
    return <section className="people-section-card">
      <div className="people-loading" role="status">
        <p className="people-loading-text">{t('peopleSearch.loading', { ns: 'home' })}</p>
        <div className="people-skeleton-row" aria-hidden="true">
          <span className="people-skeleton-avatar" />
          <div className="people-skeleton-lines">
            <span className="people-skeleton-line" />
            <span className="people-skeleton-line people-skeleton-line--short" />
          </div>
        </div>
        <div className="people-skeleton-row" aria-hidden="true">
          <span className="people-skeleton-avatar" />
          <div className="people-skeleton-lines">
            <span className="people-skeleton-line" />
            <span className="people-skeleton-line people-skeleton-line--short" />
          </div>
        </div>
      </div>
    </section>
  }

  if (state.status !== 'ready') {
    return <section className="people-section-card">
      <div className="people-state-box people-state-box--error">
        <p className="people-state-title" role="alert">{t('peopleSearch.error', { ns: 'home' })}</p>
        <button type="button" className="feed-primary" onClick={retry}>
          {t('peopleSearch.retry', { ns: 'home' })}
        </button>
      </div>
    </section>
  }

  if (state.page.items.length === 0) {
    return <section className="people-section-card">
      <div className="people-state-box" role="status">
        <span className="people-state-icon" aria-hidden="true"><FeedIcon name="search" /></span>
        <p className="people-state-title">{t('search.emptyTitle', { ns: 'people', query })}</p>
        <p className="people-state-hint">{t('search.emptyHint', { ns: 'people' })}</p>
      </div>
    </section>
  }

  return <section className="people-section-card">
    <p className="user-search-meta" role="status">
      {t('search.resultsCount', { ns: 'people', count: state.page.items.length })}
    </p>
    <ul className="user-search-results">
      {state.page.items.map(user => <li key={user.id} className="people-list-row user-search-item">
        <Link className="friends-list-person" to={user.relationship.status === 'self' ? '/profile' : `/profile/${encodeURIComponent(user.id)}`}>
          <MemberAvatar user={user} />
          <div className="people-identity-text">
            <strong>{user.fullName}</strong>
            <small>@{user.username}</small>
          </div>
        </Link>
        <div className="people-row-actions">
          {user.relationship.status === 'self'
            ? <span className="people-status-badge">{t('you', { ns: 'home' })}</span>
            : <FriendRequestActions
              receiverId={user.id}
              receiverName={user.fullName}
              relationship={user.relationship}
              showNoneStatus={false}
              onChange={next => updateRelationship(user.id, next)}
              onStale={retry}
            />}
        </div>
      </li>)}
    </ul>

    {state.page.nextCursor && <div className="people-pagination">
      {moreStatus === 'error' && <p className="people-inline-error" role="alert">
        {t('search.moreError', { ns: 'people' })}
      </p>}
      <button
        type="button"
        className={moreStatus === 'error' ? 'feed-primary' : 'people-secondary-btn'}
        onClick={() => void loadMore()}
        disabled={moreStatus === 'loading'}
        aria-busy={moreStatus === 'loading'}
      >
        {t(moreStatus === 'loading' ? 'peopleSearch.loading' : moreStatus === 'error' ? 'peopleSearch.retry' : 'peopleSearch.more', { ns: 'home' })}
      </button>
    </div>}

    {!state.page.nextCursor && (
      <p className="people-end-note">{t('search.endOfResults', { ns: 'people' })}</p>
    )}
  </section>
}
