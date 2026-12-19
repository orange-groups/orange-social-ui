import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeedIcon } from '../../feed/components/FeedIcon'
import { people } from '../landing.data'
import './photo-preview.css'

export function PhotoPreview() {
  const { t } = useTranslation('landing')
  const [isLiked, setIsLiked] = useState(false)

  return (
    <div className="photo-preview" role="group" aria-label={t('feedPreview')}>
      <div className="photo-collage">
        <div className="snapshot">
          <img src="/images/sunset.webp" width="812" height="700" fetchPriority="high" alt={t('postAlt')} />
          <div className="snapshot-byline">
            <img src={people[0].avatar} alt="" />
            <div><strong>{t('postAuthor')}</strong><span>{t('postTime')}</span></div>
            <button
              type="button"
              aria-pressed={isLiked}
              aria-label={`${t('like')} · ${isLiked ? 129 : 128}`}
              onClick={() => setIsLiked(!isLiked)}
            >
              <FeedIcon name="heart" />{isLiked ? 129 : 128}
            </button>
          </div>
        </div>
        <div className="snapshot-small" aria-hidden="true">
          <img src="/images/lake.webp" width="380" height="350" alt="" />
        </div>
        <div className="snapshot-chat">
          <img src={people[1].avatar} alt="" />
          <div><strong>{t('chatAuthor')}</strong><span>{t('chatText')}</span></div>
        </div>
        <div className="heart-sticker" aria-hidden="true"><FeedIcon name="heart" /></div>
        <svg className="snapshot-rays" viewBox="0 0 60 60" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" aria-hidden="true">
          <path d="M43 25Q38 13 38 4M29 34Q20 22 9 17M21 49Q14 46 4 47" />
        </svg>
        <svg className="snapshot-loop" viewBox="0 0 130 90" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M125 4C122 38 79 67 68 42S103 19 86 51Q70 81 8 68M23 55 6 68l15 17" />
        </svg>
      </div>
    </div>
  )
}
