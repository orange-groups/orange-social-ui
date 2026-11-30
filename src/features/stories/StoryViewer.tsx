import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccountRequest } from '../../hooks/useAccountRequest'
import { usePagedResource } from '../../hooks/usePagedResource'
import { useSession } from '../auth'
import { useRelationshipRevision } from '../friends'
import { ProtectedMedia } from '../media/ProtectedMedia'
import { deleteStory, story, storyViewers, viewStory } from './stories.api'
import type { Story } from './stories.api'

export function StoryViewer({ id, onClose, onPrevious, onNext, onRemoved, onViewed }: { id: string; onClose: () => void; onPrevious?: () => void; onNext?: () => void; onRemoved: () => void; onViewed: () => void }) {
  const { t } = useTranslation('social'), { user } = useSession(), revision = useRelationshipRevision(), begin = useAccountRequest()
  const dialog = useRef<HTMLDialogElement>(null), viewed = useRef(false)
  const key = `${id}:${revision}`, [result, setResult] = useState<{ key: string; story?: Story; error?: boolean }>()
  const [attempt, setAttempt] = useState(0), [loaded, setLoaded] = useState<string>(), [viewers, setViewers] = useState(false), [deleting, setDeleting] = useState(false), [deleteError, setDeleteError] = useState(false)
  const item = result?.key === key ? result.story : undefined
  const viewedCallback = useRef(onViewed), beginRef = useRef(begin)
  useEffect(() => { viewedCallback.current = onViewed; beginRef.current = begin })
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  useEffect(() => {
    const controller = new AbortController()
    const recheck = () => {
      void story(id, controller.signal).then(value => { if (!controller.signal.aborted) setResult({ key, story: value }) }, () => { if (!controller.signal.aborted) setResult({ key, error: true }) })
    }
    recheck()
    const timer = window.setInterval(recheck, 15000)
    document.addEventListener('visibilitychange', recheck)
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', recheck) }
  }, [id, key, attempt])
  useEffect(() => {
    if (!item) return
    const remaining = Date.parse(item.expiresAt) - Date.now()
    // Server timestamps define expiry. The server also rechecks every read.
    const timer = window.setTimeout(() => setResult({ key, error: true }), Math.max(0, remaining))
    return () => clearTimeout(timer)
  }, [item, key])
  useEffect(() => {
    if (!item || loaded !== key || item.author.id === user?.id) return
    const request = beginRef.current()
    let acknowledged = false
    const mark = () => {
      if (viewed.current || document.visibilityState !== 'visible' || !document.hasFocus() || Date.parse(item.expiresAt) <= Date.now()) return
      viewed.current = true
      void viewStory(id, request.signal).then(() => { if (request.isCurrent()) { acknowledged = true; viewedCallback.current() } }, () => { if (request.isCurrent()) viewed.current = false })
    }
    mark(); document.addEventListener('visibilitychange', mark); window.addEventListener('focus', mark)
    return () => { if (!acknowledged) viewed.current = false; request.cancel(); document.removeEventListener('visibilitychange', mark); window.removeEventListener('focus', mark) }
  }, [item, loaded, key, id, user?.id])
  async function remove() {
    if (deleting || !window.confirm(t('stories.confirmDelete'))) return
    const request = begin(); setDeleting(true); setDeleteError(false)
    try { await deleteStory(id, request.signal); if (request.isCurrent()) onRemoved() }
    catch { if (request.isCurrent()) setDeleteError(true) } finally { if (request.isCurrent()) setDeleting(false); request.finish() }
  }
  return <dialog ref={dialog} className="story-viewer" aria-label={t('stories.title')} onCancel={event => { event.preventDefault(); onClose() }}>
    <button className="feature-control" type="button" onClick={onClose}>{t('stories.close')}</button>
    {!item && result?.key !== key && <p role="status">{t('personalProfile.loading')}</p>}
    {result?.key === key && result.error && <div role="alert"><p>{t('stories.unavailable')}</p><button className="feature-control" type="button" onClick={() => setAttempt(value => value + 1)}>{t('personalProfile.retry')}</button></div>}
    {item && <>
      <h2>{item.author.fullName}</h2><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
      <ProtectedMedia key={key} loading="eager" url={item.mediaUrl} alt={item.caption ?? t('stories.image')} onLoad={() => setLoaded(key)} />
      {item.caption && <p>{item.caption}</p>}
      {item.author.id === user?.id && <div><button className="feature-control" type="button" onClick={() => setViewers(value => !value)}>{t('stories.viewers')}</button><button className="feature-control" type="button" disabled={deleting} onClick={() => void remove()}>{t('postManage.delete')}</button></div>}
      {deleteError && <p role="alert">{t('postManage.error')}</p>}
      {viewers && item.author.id === user?.id && <StoryViewers id={id} />}
    </>}
    <div className="post-interaction-actions"><button className="feature-control" type="button" disabled={!onPrevious} onClick={onPrevious}>{t('stories.previous')}</button><button className="feature-control" type="button" disabled={!onNext} onClick={onNext}>{t('stories.next')}</button></div>
  </dialog>
}
function StoryViewers({ id }: { id: string }) {
  const { t } = useTranslation('social'), { user } = useSession()
  const [total, setTotal] = useState(0)
  const load = useCallback(async (signal: AbortSignal, cursor?: string) => { const page = await storyViewers(id, signal, cursor); if (!signal.aborted) setTotal(page.total); return page }, [id])
  const list = usePagedResource(`${user?.id}:${id}`, load)
  return <section><h3>{t('stories.viewerCount', { count: total })}</h3>
    {list.isLoading && <p role="status">{t('personalProfile.loading')}</p>}
    {(list.hasError || list.more === 'error') && <p role="alert">{t('stories.viewerError')}</p>}
    <button className="feature-control" type="button" onClick={list.refresh}>{t('personalProfile.retry')}</button>
    <ul>{list.items.map(viewer => <li key={viewer.id}>{viewer.fullName} · <time dateTime={viewer.viewedAt}>{new Date(viewer.viewedAt).toLocaleString()}</time></li>)}</ul>
    {list.cursor && <button className="feature-control" type="button" disabled={list.more === 'loading'} onClick={() => void list.loadMore()}>{t('chat.more')}</button>}
  </section>
}
