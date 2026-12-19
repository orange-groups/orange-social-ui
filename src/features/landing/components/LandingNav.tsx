import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Brand } from '../../../components/common/Brand'
import { AppearanceControls } from '../../../components/preferences/AppearanceControls'

export function LandingNav({ isSignedIn }: { isSignedIn: boolean }) {
  const { t } = useTranslation('landing')
  const [isOpen, setIsOpen] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [isOpen])

  return (
    <nav
      className="landing-nav shell"
      aria-label={t('navLabel')}
      ref={nav}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && isOpen) {
          setIsOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <Brand />
      <button
        className="menu-button"
        type="button"
        ref={trigger}
        aria-label={t(isOpen ? 'menuClose' : 'menuOpen')}
        aria-expanded={isOpen}
        aria-controls="landing-links"
        onClick={() => setIsOpen(!isOpen)}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d={isOpen ? 'M5 5l14 14M5 19 19 5' : 'M3 5h18M3 12h18M3 19h18'} />
        </svg>
      </button>
      <div className={`landing-links${isOpen ? ' is-open' : ''}`} id="landing-links">
        {(['inside', 'values', 'community'] as const).map(section => (
          <a href={`#${section}`} key={section} onClick={() => setIsOpen(false)}>{t(section)}</a>
        ))}
        <div className="nav-actions">
          {!isSignedIn && <Link to="/login" onClick={() => setIsOpen(false)}>{t('login')}</Link>}
          <Link className="landing-button" to={isSignedIn ? '/home' : '/register'} onClick={() => setIsOpen(false)}>{t(isSignedIn ? 'openFeed' : 'register')}</Link>
        </div>
      </div>
      <AppearanceControls />
    </nav>
  )
}
