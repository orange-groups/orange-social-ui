import { useEffect, useEffectEvent, useRef } from 'react'
import { useTranslation } from 'react-i18next'

type FeedPaginationProps = {
  cursor: string
  status: 'idle' | 'loading' | 'error'
  loadMore: () => Promise<void>
}

/** A short page, a resize or a new cursor alone should never request another page. */
export function FeedPagination({ cursor, status, loadMore }: FeedPaginationProps) {
  const { t } = useTranslation('home')
  const button = useRef<HTMLButtonElement>(null)
  const requestNext = useEffectEvent(() => {
    if (status === 'idle') void loadMore()
  })

  useEffect(() => {
    const target = button.current
    if (!target || status !== 'idle') return
    let previous = window.scrollY
    function onScroll() {
      const top = window.scrollY
      const down = top > previous
      previous = top
      if (!down || !target || target.getBoundingClientRect().top > window.innerHeight + 280) return
      window.removeEventListener('scroll', onScroll)
      requestNext()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [cursor, status])

  return <>
    {status === 'error' && <p role="alert">{t('friendFeed.moreError')}</p>}
    <button ref={button} type="button" className="feature-control feed-primary feed-more"
      disabled={status === 'loading'} aria-busy={status === 'loading'} onClick={() => void loadMore()}>
      {t(status === 'loading' ? 'friendFeed.loading' : status === 'error' ? 'friendFeed.retry' : 'friendFeed.more')}
    </button>
  </>
}
