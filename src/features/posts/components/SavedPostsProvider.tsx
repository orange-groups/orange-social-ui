import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import type { PersonalPost } from '../api/posts.api'
import { SavedPostsContext } from '../saved-posts-context'

export function SavedPostsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['home', 'activity'])
  const location = useLocation()
  const [posts, setPosts] = useState<readonly PersonalPost[]>([])
  const [notice, setNotice] = useState<{ page: string }>()

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function toggleSaved(post: PersonalPost) {
    const isSaved = posts.some(item => item.id === post.id)
    setPosts(isSaved ? posts.filter(item => item.id !== post.id) : [post, ...posts])
    setNotice(isSaved || location.pathname === '/saved' ? undefined : { page: location.key })
  }

  function syncSaved(id: string, post: PersonalPost | null) {
    setPosts(current => post
      ? current.map(item => item.id === id ? post : item)
      : current.filter(item => item.id !== id))
    if (!post) setNotice(undefined)
  }

  return <SavedPostsContext.Provider value={{ posts, toggleSaved, syncSaved }}>
    {children}
    <div className="feed-toast" role="status">
      {notice?.page === location.key && <>
        <span>{t('saved.addedNotice', { ns: 'activity' })}</span>
        <Link to="/saved" onClick={() => setNotice(undefined)}>{t('saved')}</Link>
      </>}
    </div>
  </SavedPostsContext.Provider>
}
