import { use, useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ThemeContext } from '../../app/theme/ThemeContext'
import { clearSession, setSession } from '../../features/auth/session.store'
import { createPostMockStore, installPostMockFetch, MOCK_USER, type PostMockStore } from './mock-fetch'
import { PostUiMock } from './PostUiMock'
import { ProfileUiMock, SettingsUiMock } from './ProfileSettingsUiMock'
import './dev-ui-mocks.css'

type MockSection = {
  id: string
  label: string
  wide?: boolean
  component: ComponentType<{ store: PostMockStore; onReset: () => void }>
}

const MOCK_SECTIONS: MockSection[] = [
  { id: 'profile', label: 'Trang cá nhân (Profile)', wide: true, component: ProfileUiMock },
  { id: 'settings', label: 'Cài đặt (Settings)', wide: true, component: SettingsUiMock },
  { id: 'posts', label: 'UI Bài viết (Post Interactions)', component: PostUiMock },
]

export function DevUiMockPage() {
  const { section } = useParams()
  const { i18n } = useTranslation()
  const themeCtx = use(ThemeContext)
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop')
  const [resetCount, setResetCount] = useState(0)
  const [store, setStore] = useState<PostMockStore>(() => createPostMockStore())

  useEffect(() => {
    setSession({ accessToken: 'dev-mock-token', user: MOCK_USER })
    const restoreFetch = installPostMockFetch(store)
    return () => {
      restoreFetch()
      clearSession()
    }
  }, [store])

  const active = MOCK_SECTIONS.find(item => item.id === section) ?? MOCK_SECTIONS[0]
  const ActiveComponent = active.component
  const lang = i18n.language.startsWith('en') ? 'en' : 'vi'

  function resetStore() {
    setStore(createPostMockStore())
    setResetCount(c => c + 1)
  }

  return <div className="dev-mock-shell orange-feed">
    <header className="dev-mock-toolbar">
      <div className="dev-mock-title-row">
        <span className="dev-mock-badge">Mock Mode · Không gọi BE</span>
        <nav className="dev-mock-tabs" aria-label="UI mock sections">
          {MOCK_SECTIONS.map(item => (
            <Link
              key={item.id}
              to={`/dev/ui/${item.id}`}
              className={`dev-mock-tab${item.id === active.id ? ' is-active' : ''}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="dev-mock-controls">
        <button
          type="button"
          className="dev-mock-btn"
          onClick={() => setViewport(v => v === 'desktop' ? 'mobile' : 'desktop')}
        >
          {viewport === 'desktop' ? 'Viewport: Desktop' : 'Viewport: Mobile 390px'}
        </button>
        <button
          type="button"
          className="dev-mock-btn"
          onClick={() => void i18n.changeLanguage(lang === 'vi' ? 'en' : 'vi')}
        >
          Ngôn ngữ: {lang.toUpperCase()}
        </button>
        {themeCtx && (
          <button type="button" className="dev-mock-btn" onClick={themeCtx.toggleTheme}>
            Theme: {themeCtx.theme === 'light' ? 'Light' : 'Dark'}
          </button>
        )}
      </div>
    </header>

    <main className={`dev-mock-stage${active.wide ? ' is-wide' : ''}${viewport === 'mobile' ? ' is-mobile' : ''}`}>
      <ActiveComponent key={`${active.id}-${resetCount}`} store={store} onReset={resetStore} />
    </main>
  </div>
}
