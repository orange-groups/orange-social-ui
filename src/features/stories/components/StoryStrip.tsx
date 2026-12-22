import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { useRelationshipRevision } from '../../friends'
import { stories } from '../stories.api'
import type { Story } from '../stories.api'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { useStoryImage } from '../hooks/useStoryImage'
import { StoryComposer } from './StoryComposer'
import { StoryViewer } from './StoryViewer'
import '../stories.css'

type ThumbnailProps = {
  author: Story['author']
  preview?: string
  children?: ReactNode
}

function StoryThumbnail({ author, preview, children }: ThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string>()
  const src = preview || author.avatarUrl
  return (
    <span className="story-thumb">
      <span className="story-photo" aria-hidden="true">
        {src && src !== failedSrc
          ? <img src={src} alt="" onError={() => setFailedSrc(src)} />
          : (author.fullName.trim() || author.username).charAt(0).toUpperCase()}
      </span>
      {children}
    </span>
  )
}

function StoryCover({ items, own, open }: { items: Story[]; own: boolean; open: () => void }) {
  const { t } = useTranslation('home')
  const { author, mediaUrl } = items[0]
  const image = useStoryImage(mediaUrl, true)
  const unseen = !own && items.some(item => !item.viewed)
  const label = own ? t('story.mine') : author.fullName
  return (
    <button type="button" className="story-cover" data-unseen={unseen} onClick={open} aria-haspopup="dialog" title={label}>
      <StoryThumbnail author={author} preview={image?.src}>
        {items.length > 1 && <span className="story-count">{items.length}</span>}
      </StoryThumbnail>
      <strong>{label}</strong>
      {!own && <span className="sr-only">{t(unseen ? 'story.unseen' : 'story.seen')}</span>}
    </button>
  )
}

export function StoryStrip() {
  const { user } = useSession()
  return user && <AccountStories key={user.id} user={user} />
}

function AccountStories({ user }: { user: Story['author'] }) {
  const userId = user.id
  const { t } = useTranslation('home')
  const revision = useRelationshipRevision()
  const list = usePagedResource(`${userId}:${revision}`, stories)
  const [creating, setCreating] = useState(false)
  const [selection, setSelection] = useState<{ ids: string[]; index: number }>()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const expiries = list.items.map(item => Date.parse(item.expiresAt)).filter(time => time > now)
    const timer = expiries.length
      ? window.setTimeout(tick, Math.max(1, Math.min(...expiries) - Date.now()))
      : undefined
    document.addEventListener('visibilitychange', tick)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', tick) }
  }, [list.items, now])

  const groups = new Map<string, Story[]>()
  for (const item of list.items) {
    if (Date.parse(item.expiresAt) > now) groups.set(item.author.id, [...(groups.get(item.author.id) ?? []), item])
  }
  const priority = (items: Story[]) => items[0].author.id === userId ? 0 : items.some(item => !item.viewed) ? 1 : 2
  const ordered = Array.from(groups.values()).sort((a, b) => priority(a) - priority(b))

  function open(items: Story[]) {
    const queue = [...items].reverse()
    const first = queue.findIndex(item => !item.viewed)
    setSelection({ ids: queue.map(item => item.id), index: Math.max(0, first) })
  }

  const hasStories = ordered.length > 0
  const showInvite = !hasStories && !list.cursor
  const createButton = (
    <button className="story-create" type="button" aria-haspopup="dialog" onClick={() => setCreating(true)}>
      <StoryThumbnail author={user}>
        <span className="story-plus"><FeedIcon name="plus" /></span>
      </StoryThumbnail>
      <strong>{t('story.create')}</strong>
    </button>
  )

  return (
    <section className="feed-card feed-stories" aria-label={t('stories')} data-compact={!hasStories}>
      <h2 className={hasStories ? 'story-heading' : 'sr-only'}>{t('stories')}</h2>
      {showInvite && <div className="story-invite">
        {createButton}
        {list.isLoading ? <p role="status">{t('story.loading')}</p>
          : list.hasError ? <p role="alert">{t('story.loadError')}</p>
          : <p>{t('story.empty')}</p>}
      </div>}
      <button className="story-refresh" type="button" onClick={list.refresh} disabled={list.isLoading}
        aria-label={t('friendFeed.refresh')} title={t('friendFeed.refresh')}>
        <FeedIcon name="refresh" />
      </button>
      {!showInvite && <div className="story-strip">
        {createButton}
        {ordered.map(items => <StoryCover key={items[0].author.id} items={items} own={items[0].author.id === userId} open={() => open(items)} />)}
        {list.cursor && <button className="story-more" type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>
          <span className="story-thumb"><FeedIcon name={list.more === 'error' ? 'refresh' : 'arrow'} /></span>
          <strong>{t(list.more === 'loading' ? 'story.loading' : list.more === 'error' ? 'friendFeed.retry' : 'story.more')}</strong>
        </button>}
      </div>}
      {creating && <StoryComposer onClose={() => setCreating(false)} onCreated={item => {
        if (list.isLoading || list.hasError) list.refresh()
        else list.updateItems(items => [item, ...items.filter(current => current.id !== item.id)])
        setCreating(false)
      }} />}
      {selection && <StoryViewer key={selection.ids[selection.index]} id={selection.ids[selection.index]}
        index={selection.index} count={selection.ids.length}
        onMove={index => setSelection({ ...selection, index })}
        onClose={() => setSelection(undefined)}
        onRemoved={() => { setSelection(undefined); list.refresh() }}
        onViewed={() => list.updateItems(items => items.map(item => item.id === selection.ids[selection.index] ? { ...item, viewed: true } : item))}
      />}
    </section>
  )
}
