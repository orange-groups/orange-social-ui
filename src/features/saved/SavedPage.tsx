import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { FeedIcon } from '../feed/components/FeedIcon'
import { useRelationshipRevision } from '../friends'
import { PersonalPostCard } from '../posts'
import { usePostRevision } from '../posts/post-state'
import { listSaved } from './saved.api'
import type { SavedFilter } from './saved.api'
import { SaveButton } from './SaveButton'
import { useSavedPost, useSavedRevision } from './useSavedPost'
import './saved-posts.css'

const FILTERS = { all: 'saved.filterAll', media: 'saved.filterMedia', text: 'saved.filterText' } as const

function UndoUnsave({ postId, dismiss }: { postId: string; dismiss: () => void }) {
  const { t } = useTranslation(['activity', 'social', 'home'])
  const { saved, status, toggle } = useSavedPost({ postId, initialSaved: false })
  if (saved) return null
  return <div className="saved-undo" role="status">
    <span>{status === 'error' ? t('savedPosts.error', { ns: 'social' }) : t('saved.removedNotice')}</span>
    <button type="button" className="saved-toast-undo" disabled={status === 'saving'}
      onClick={async () => { if (await toggle()) dismiss() }}>{t('saved.undo')}</button>
    <button type="button" className="feed-icon-button" aria-label={t('close', { ns: 'home' })}
      disabled={status === 'saving'} onClick={dismiss}><FeedIcon name="close" /></button>
  </div>
}

export function SavedPage() {
  const { t } = useTranslation(['social', 'activity', 'home'])
  const { user } = useSession()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [filter, setFilter] = useState<SavedFilter>('all')
  const [removed, setRemoved] = useState<string>()
  const revision = useSavedRevision(), relationship = useRelationshipRevision(), postRevision = usePostRevision()
  const load = useCallback(async (signal: AbortSignal, cursor?: string) => {
    const page = await listSaved(query, signal, cursor, filter)
    return { ...page, items: page.items.map(item => ({ ...item, id: item.postId })) }
  }, [query, filter])
  const list = usePagedResource(`${user?.id}:${query}:${filter}:${revision}:${relationship}:${postRevision}`, load)
  usePageTitle(t('savedPosts.title'))
  return <section className="saved-page">
    <header className="feed-card saved-header-card">
      <h1>{t('savedPosts.title')}</h1>
      <form className="saved-toolbar" role="search" onSubmit={event => { event.preventDefault(); setQuery(draft.trim()) }}>
        <div className="saved-search-field">
          <FeedIcon name="search" />
          <input type="search" value={draft} maxLength={100} aria-label={t('saved.searchLabel', { ns: 'activity' })}
            placeholder={t('saved.searchPlaceholder', { ns: 'activity' })} onChange={event => setDraft(event.target.value)} />
          {(query || draft) && <button type="button" className="saved-search-clear" aria-label={t('clearSearch', { ns: 'home' })}
            onClick={() => { setDraft(''); setQuery('') }}><FeedIcon name="close" /></button>}
        </div>
        <div className="saved-toolbar-row">
          <div className="saved-filters" role="group" aria-label={t('saved.filterLabel', { ns: 'activity' })}>
            {(['all', 'media', 'text'] as const).map(value => <button type="button" key={value}
              className="saved-filter-btn" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {t(FILTERS[value], { ns: 'activity' })}
            </button>)}
          </div>
          <button type="submit" className="feed-primary">{t('savedPosts.search')}</button>
        </div>
      </form>
    </header>
    {removed && <UndoUnsave key={removed} postId={removed} dismiss={() => setRemoved(undefined)} />}
    {list.isLoading && <p role="status">{t('ownPosts.loading')}</p>}
    {list.hasError && <p role="alert">{t('savedPosts.error')} <button onClick={list.refresh}>{t('personalProfile.retry')}</button></p>}
    {!list.isLoading && !list.hasError && !list.items.length && <p className="feed-card feed-empty">{t(query || filter !== 'all' ? 'savedPosts.noResults' : 'savedPosts.empty')}</p>}
    {list.items.map(item => item.available && item.post ? <div key={item.id}>
      <PersonalPostCard post={item.post} linkAuthor initialSaved onUnsave={setRemoved} />
      <Link className="saved-open-link" to={`/posts/${encodeURIComponent(item.postId)}`}>{t('savedPosts.open')} <FeedIcon name="arrow" /></Link>
    </div> : <article key={item.id} className="feed-card feed-empty"><p>{t('savedPosts.unavailable')}</p><SaveButton postId={item.postId} initialSaved /></article>)}
    {list.more === 'error' && <p role="alert">{t('savedPosts.error')}</p>}
    {list.cursor && <button className="feed-primary" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t(list.more === 'error' ? 'personalProfile.retry' : 'ownPosts.more')}</button>}
  </section>
}
