import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { apiBlobRequest } from '../../lib/api-client'
import { useSession } from '../auth'
import { useRelationshipRevision } from '../friends'

export function ProtectedMedia({ url, type = 'image', alt, onLoad, className, loading = 'lazy', wrapImage }: {
  url: string
  type?: 'image' | 'video'
  alt: string
  onLoad?: () => void
  className?: string
  loading?: 'eager' | 'lazy'
  wrapImage?: (image: ReactElement) => ReactElement
}) {
  const { t } = useTranslation('social')
  const { user } = useSession()
  const revision = useRelationshipRevision()
  const key = `${user?.id}:${url}:${revision}`
  const [result, setResult] = useState<{ key: string; url?: string; failed?: boolean }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined
    void apiBlobRequest(url, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      objectUrl = URL.createObjectURL(blob)
      setResult({ key, url: objectUrl })
    }, () => { if (!controller.signal.aborted) setResult({ key, failed: true }) })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [key, url, attempt])
  const current = result?.key === key ? result : undefined
  if (current?.failed) return <div role="alert"><p>{t('media.loadError')}</p><button className="feature-control" type="button" onClick={() => setAttempt(value => value + 1)}>{t('personalProfile.retry')}</button></div>
  if (!current?.url) return <span role="status">{t('media.loading')}</span>
  const failed = () => setResult(previous => previous?.key === key ? { key, failed: true } : previous)
  if (type === 'video') return <video className={className} src={current.url} controls preload="metadata" aria-label={alt} onLoadedData={onLoad} onError={failed} />
  const image = <img className={className} src={current.url} alt={alt} onLoad={onLoad} onError={failed} loading={loading} />
  return wrapImage ? wrapImage(image) : image
}
