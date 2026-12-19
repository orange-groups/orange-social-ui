import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Brand } from './components/common/Brand'
import { useSession } from './features/auth'
import { FeedIcon } from './features/feed/components/FeedIcon'
import { LandingNav } from './features/landing/components/LandingNav'
import { PhotoPreview } from './features/landing/components/PhotoPreview'
import { people } from './features/landing/landing.data'
import { usePageTitle } from './hooks/usePageTitle'
import './App.css'

const FEATURES = [
  { icon: 'photo', title: 'featureFeedTitle', description: 'featureFeedDescription' },
  { icon: 'friends', title: 'featureGroupsTitle', description: 'featureGroupsDescription' },
  { icon: 'heart', title: 'featureAttentionTitle', description: 'featureAttentionDescription' },
] as const

function App() {
  const { t } = useTranslation('landing')
  const { t: common } = useTranslation('common')
  const { status } = useSession()
  const isSignedIn = status === 'authenticated'
  const destination = isSignedIn ? '/home' : '/register'
  const actionLabel = t(isSignedIn ? 'openFeed' : 'join')
  usePageTitle(common('homeTitle'))
  useEffect(() => {
    document.querySelector('meta[name="description"]')?.setAttribute('content', common('homeDescription'))
  }, [common])

  return (
    <div className="landing" id="top">
      <LandingNav isSignedIn={isSignedIn} />
      <main>
        <section className="hero shell" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <svg aria-hidden="true" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M13 2v22M2 13h22M5 5l16 16M5 21 21 5" />
              </svg>
              {t('eyebrow')}
            </p>
            <h1 id="hero-title">{t('heroTitle')}<br />
              <em>{t('heroAccent')}
                <svg aria-hidden="true" viewBox="0 0 290 24" fill="currentColor">
                  <path d="M2 16Q125-9 276 8Q300 13 281 15Q131 5 9 22Q-1 23 2 16" />
                </svg>
              </em>
            </h1>
            <p className="hero-description">{t('heroDescription')}</p>
            <div className="hero-actions">
              <Link className="landing-button" to={destination}>{actionLabel}<FeedIcon name="arrow" /></Link>
              <a className="explore-link" href="#inside">{t('explore')}<FeedIcon name="arrow" /></a>
            </div>
            <div className="people-row">
              <div className="avatar-stack" aria-hidden="true">
                {people.map(person => <img key={person.name} src={person.avatar} alt="" width="40" height="40" />)}
              </div>
              <p><strong>{t('peopleCount')}</strong> {t('peopleNote')}</p>
            </div>
          </div>
          <PhotoPreview />
        </section>

        <section className="inside" id="inside" aria-labelledby="inside-title">
          <svg className="landing-wave" viewBox="0 0 1440 62" preserveAspectRatio="none" aria-hidden="true">
            <path fill="currentColor" d="M0 34C230-47 448 65 746 32S1214-18 1440 38V62H0Z" />
          </svg>
          <div className="shell">
            <h2 id="inside-title"><Trans t={t} i18nKey="insideTitle" components={{ accent: <em /> }} /></h2>
            <div className="feature-list">
              {FEATURES.map(feature => (
                <article key={feature.title}>
                  <FeedIcon name={feature.icon} />
                  <h3>{t(feature.title)}</h3>
                  <p>{t(feature.description)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section shell" id="values">
          <img loading="lazy" width="900" height="650" src="/images/friends.webp" alt={t('friendsAlt')} />
          <div>
            <p className="eyebrow">{t('beliefEyebrow')}</p>
            <h2>{t('beliefTitle')} <em>{t('beliefAccent')}</em> {t('beliefEnd')}</h2>
            <blockquote>{t('quote')}</blockquote>
            <div className="quote-person">
              <img src={people[2].avatar} alt="" width="40" height="40" />
              <div><strong>{t('quoteAuthor')}</strong><span>{t('quoteRole')}</span></div>
            </div>
          </div>
        </section>

        <section className="landing-section shell" id="community">
          <div>
            <p className="eyebrow">{t('communityEyebrow')}</p>
            <h2>{t('communityTitle')} <em>{t('communityEnd')}</em></h2>
            <p>{t('communityDescription')}</p>
            <Link className="landing-button" to={destination}>{actionLabel}<FeedIcon name="arrow" /></Link>
          </div>
          <img loading="lazy" width="940" height="670" src="/images/hike.webp" alt={t('outdoorAlt')} />
        </section>
      </main>

      <footer className="landing-footer" id="join">
        <div className="shell">
          <Brand to="/#top" />
          <span>{t('copyright')}</span>
          <div className="footer-links">
            <a href="mailto:hello@orange.social">{t('contact')}</a>
            {!isSignedIn && <Link to="/login">{t('login')}</Link>}
            <Link to={destination}>{actionLabel}</Link>
          </div>
          <a href="#top" aria-label={t('logoLabel')}><FeedIcon name="arrow" /></a>
        </div>
      </footer>
    </div>
  )
}

export default App
