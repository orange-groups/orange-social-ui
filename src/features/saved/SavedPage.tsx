import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { useRelationshipRevision } from '../friends'
import { PersonalPostCard } from '../posts'
import { usePostRevision } from '../posts/post-state'
import { listSaved } from './saved.api'
import { SaveButton } from './SaveButton'
import { useSavedRevision } from './useSavedPost'

export function SavedPage() {
  const { t } = useTranslation('social')
  const { user } = useSession()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const revision = useSavedRevision(), relationship = useRelationshipRevision(), postRevision = usePostRevision()
  const load = useCallback(async (signal: AbortSignal, cursor?: string) => {
    const page = await listSaved(query, signal, cursor)
    return { ...page, items: page.items.map(item => ({ ...item, id: item.postId })) }
  }, [query])
  const list = usePagedResource(`${user?.id}:${query}:${revision}:${relationship}:${postRevision}`, load)
  usePageTitle(t('savedPosts.title'))
  return <>
    <h1>{t('savedPosts.title')}</h1>
    <form className="feed-card saved-search" role="search" onSubmit={event => { event.preventDefault(); setQuery(draft.trim()) }}>
      <label>{t('savedPosts.search')}<input type="search" value={draft} maxLength={100} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit" className="feed-primary">{t('savedPosts.search')}</button>
    </form>
    {list.isLoading && <p role="status">{t('personalProfile.loading')}</p>}
    {list.hasError && <p role="alert">{t('savedPosts.error')} <button onClick={list.refresh}>{t('personalProfile.retry')}</button></p>}
    {!list.isLoading && !list.hasError && !list.items.length && <p className="feed-card feed-empty">{t(query ? 'savedPosts.noResults' : 'savedPosts.empty')}</p>}
    {list.items.map(item => item.available && item.post ? <div key={item.id}>
      <PersonalPostCard post={item.post} linkAuthor />
      <Link className="feed-side-link" to={`/posts/${encodeURIComponent(item.postId)}`}>{t('savedPosts.open')}</Link>
    </div> : <article key={item.id} className="feed-card feed-empty"><p>{t('savedPosts.unavailable')}</p><SaveButton postId={item.postId} initialSaved /></article>)}
    {list.more === 'error' && <p role="alert">{t('savedPosts.error')}</p>}
    {list.cursor && <button className="feed-primary" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t(list.more === 'error' ? 'personalProfile.retry' : 'ownPosts.more')}</button>}
  </>
}
