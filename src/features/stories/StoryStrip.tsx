import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { useRelationshipRevision } from '../friends'
import { stories } from './stories.api'
import type { Story } from './stories.api'
import { StoryComposer } from './StoryComposer'
import { StoryViewer } from './StoryViewer'
import './stories.css'
export function StoryStrip() {
  const { t } = useTranslation('social'), { user } = useSession(), revision = useRelationshipRevision()
  const load = useCallback((signal: AbortSignal, cursor?: string) => stories(signal, cursor), [])
  const list = usePagedResource(`${user?.id}:stories:${revision}`, load)
  const [creating, setCreating] = useState(false), [selection, setSelection] = useState<{ ids: string[]; index: number }>()
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer) }, [])
  const groups = new Map<string, Story[]>()
  list.items.filter(item => Date.parse(item.expiresAt) > now).forEach(item => groups.set(item.author.id, [...(groups.get(item.author.id) ?? []), item]))
  const ordered = [...groups.values()].sort((a, b) => Number(a.every(item => item.viewed)) - Number(b.every(item => item.viewed)) || b[0].createdAt.localeCompare(a[0].createdAt))
  const chosen = selection?.ids[selection.index]
  return <section className="feed-stories" aria-label={t('stories.title')}>
    <div className="feed-section-title story-strip-heading"><h2>{t('stories.title')}</h2><button className="feature-control" type="button" onClick={() => setCreating(true)}>{t('stories.create')}</button><button className="feature-control" type="button" onClick={list.refresh}>{t('stories.refresh')}</button></div>
    {creating && <StoryComposer onClose={() => setCreating(false)} onCreated={item => { list.updateItems(items => [item, ...items]); setCreating(false) }} />}
    {list.isLoading && <p role="status">{t('personalProfile.loading')}</p>}
    {(list.hasError || list.more === 'error') && <p role="alert">{t('stories.loadError')}</p>}
    {!list.isLoading && !list.hasError && !ordered.length && <p>{t('stories.empty')}</p>}
    <div className="story-strip">{ordered.map(items => <button key={items[0].author.id} type="button" className="feature-control story-author" data-unseen={items.some(item => !item.viewed)} onClick={() => setSelection({ ids: [...items].sort((a,b) => a.createdAt.localeCompare(b.createdAt)).map(item => item.id), index: 0 })}>
      {items[0].author.avatarUrl ? <img src={items[0].author.avatarUrl} alt="" /> : <span aria-hidden="true">{items[0].author.fullName.charAt(0)}</span>}
      <strong>{items[0].author.fullName}</strong><small>{t(items.every(item => item.viewed) ? 'stories.seen' : 'stories.unseen')}</small>
    </button>)}</div>
    {list.cursor && <button className="feature-control" type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t('chat.more')}</button>}
    {chosen && <StoryViewer key={chosen} id={chosen} onClose={() => setSelection(undefined)} onViewed={() => list.updateItems(items => items.map(item => item.id === chosen ? { ...item, viewed: true } : item))} onRemoved={() => { list.updateItems(items => items.filter(item => item.id !== chosen)); setSelection(undefined) }}
      onPrevious={selection.index > 0 ? () => setSelection({ ...selection, index: selection.index - 1 }) : undefined} onNext={selection.index < selection.ids.length - 1 ? () => setSelection({ ...selection, index: selection.index + 1 }) : undefined} />}
  </section>
}
