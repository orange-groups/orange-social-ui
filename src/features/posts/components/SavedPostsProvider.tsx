import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { SavedPostsContext } from '../saved-posts-context'

export function SavedPostsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['home', 'activity'])
  const location = useLocation()
  const [ids, setIds] = useState<string[]>([])
  const [notice, setNotice] = useState<{ page: string }>()

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function toggleSaved(id: string) {
    const isSaved = ids.includes(id)
    setIds(isSaved ? ids.filter(item => item !== id) : [id, ...ids])
    setNotice(isSaved || location.pathname === '/saved' ? undefined : { page: location.key })
  }

  const forgetSaved = useCallback((removed: string[]) => {
    if (!removed.length) return
    const hidden = new Set(removed)
    setIds(current => current.filter(id => !hidden.has(id)))
    setNotice(undefined)
  }, [])

  return <SavedPostsContext.Provider value={{ ids, toggleSaved, forgetSaved }}>
    {children}
    <div className="feed-toast" role="status">
      {notice?.page === location.key && <>
        <span>{t('saved.addedNotice', { ns: 'activity' })}</span>
        <Link to="/saved" onClick={() => setNotice(undefined)}>{t('saved')}</Link>
      </>}
    </div>
  </SavedPostsContext.Provider>
}
