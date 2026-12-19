import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../auth'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { storyViewers } from '../stories.api'
import { usePagedResource } from '../../../hooks/usePagedResource'
import { useStoryViewer } from '../hooks/useStoryViewer'
import { StoryDialog } from './StoryDialog'

type ViewerProps = {
  id: string
  index: number
  count: number
  onClose: () => void
  onRemoved: () => void
  onViewed: () => void
  onMove: (index: number) => void
}

export function StoryViewer(props: ViewerProps) {
  const [attempt, setAttempt] = useState(0)
  return <StorySlide key={attempt} {...props} retry={() => setAttempt(value => value + 1)} />
}

function StorySlide({ id, index, count, onMove, onClose, onRemoved, onViewed, retry }: ViewerProps & { retry: () => void }) {
  const { t, i18n } = useTranslation('home')
  const { user } = useSession()
  const slide = useStoryViewer(id, user?.id, onViewed, onRemoved)
  const [panel, setPanel] = useState<'viewers' | 'delete'>()
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const previous = index > 0 ? () => onMove(index - 1) : undefined
  const next = index + 1 < count ? () => onMove(index + 1) : undefined
  const { item, error } = slide
  const close = error === 'unavailable' ? onRemoved : onClose
  const playing = slide.canView && !panel && !paused && !!next && !error
  return (
    <StoryDialog title={item?.author.fullName ?? t('stories')} onClose={close} busy={slide.deleting}
      onPrevious={!panel ? previous : undefined} onNext={!panel ? next : undefined}>
      {error ? <div className="story-status" role="alert">
        <p>{t(`story.${error}`)}</p>
        <button type="button" disabled={slide.deleting} onClick={retry}>{t('friendFeed.retry')}</button>
      </div> : item && <>
        <div className="story-meta">
          <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' })}</time>
          <span>{t(item.audience === 'friends' ? 'friendsOnly' : 'onlyMe')}</span>
        </div>
        <div className="story-progress" aria-hidden="true">
          <span style={{ width: `${index / count * 100}%` }} />
          <span className="story-elapsed" style={{ width: `${100 / count}%`, animationPlayState: playing ? 'running' : 'paused' }}
            data-last={!next} onAnimationEnd={() => { if (playing) next?.() }} />
        </div>
        <div className="story-stage">
          {slide.image?.src && <img src={slide.image.src} alt={item.caption || t('story.image')} onLoad={slide.onLoad} onError={slide.onError} />}
          {!slide.loaded && <span role="status">{t('story.loading')}</span>}
        </div>
        {item.caption && <p className="story-caption">{item.caption}</p>}
        {slide.own && <div className="story-owner">
          <button type="button" disabled={slide.deleting} aria-expanded={panel === 'viewers'} onClick={() => setPanel(panel === 'viewers' ? undefined : 'viewers')}>{t('story.viewers')}</button>
          <button type="button" disabled={slide.deleting} onClick={() => setPanel('delete')}>{t('story.delete')}</button>
        </div>}
        {panel === 'viewers' && <ViewerList id={id} />}
        {panel === 'delete' && <div className="story-status">
          <p>{t('story.confirmDelete')}</p>
          {slide.deleteError && <p role="alert">{t('story.deleteError')}</p>}
          <button type="button" disabled={slide.deleting} onClick={() => setPanel(undefined)}>{t('cancel')}</button>
          <button className="feed-primary" type="button" disabled={slide.deleting} onClick={() => void slide.remove()}>{t('confirm')}</button>
        </div>}
      </>}
      {!error && !item && <p className="story-status" role="status">{t('story.loading')}</p>}
      {count > 1 && !panel && <div className="story-navigation">
        <button aria-label={t('story.previous')} type="button" disabled={!previous} onClick={previous}><FeedIcon name="arrow" /></button>
        <span>{index + 1} / {count}</span>
        {next && !error && <button type="button" onClick={() => setPaused(!paused)}>{t(paused ? 'story.play' : 'story.pause')}</button>}
        <button aria-label={t('story.next')} type="button" disabled={!next} onClick={next}><FeedIcon name="arrow" /></button>
      </div>}
    </StoryDialog>
  )
}

function ViewerList({ id }: { id: string }) {
  const { t, i18n } = useTranslation('home')
  const [total, setTotal] = useState(0)
  const load = useCallback(async (signal: AbortSignal, cursor?: string) => {
    const page = await storyViewers(id, signal, cursor)
    if (!signal.aborted) setTotal(page.total)
    return page
  }, [id])
  const list = usePagedResource(id, load)
  return <section className="story-viewers">
    {list.isLoading ? <p role="status">{t('story.loading')}</p> : list.hasError
      ? <button type="button" onClick={list.refresh}>{t('friendFeed.retry')}</button>
      : <h3>{t('story.total', { count: total })}</h3>}
    {list.items.map(viewer => <p key={viewer.id}>{viewer.fullName}
      <time dateTime={viewer.viewedAt}>{new Date(viewer.viewedAt).toLocaleTimeString(i18n.language, { timeStyle: 'short' })}</time>
    </p>)}
    {list.cursor && <button type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>
      {t(list.more === 'error' ? 'friendFeed.retry' : 'story.more')}
    </button>}
  </section>
}
