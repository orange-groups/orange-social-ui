import { useEffect, useRef, useState } from 'react'

export type ResourcePage<T> = { items: T[]; nextCursor: string | null }

/** A bounded server page; key changes mask old data before the next effect runs. */
export function usePagedResource<T extends { id: string }>(key: string, load: (signal: AbortSignal, cursor?: string) => Promise<ResourcePage<T>>) {
  const [result, setResult] = useState<{ key: string; page?: ResourcePage<T>; error?: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const request = useRef<AbortController | null>(null)
  const pending = useRef<AbortController | null>(null)
  const current = result?.key === key ? result : undefined
  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    pending.current = null
    void load(controller.signal).then(page => {
      if (!controller.signal.aborted) { setResult({ key, page }); setMore('idle') }
    }, () => { if (!controller.signal.aborted) setResult({ key, error: true }) })
    return () => controller.abort()
  }, [key, load, attempt])
  function refresh() {
    request.current?.abort()
    setResult(undefined)
    setMore('idle')
    setAttempt(value => value + 1)
  }
  async function loadMore() {
    const controller = request.current
    if (!controller || controller.signal.aborted || pending.current || !current?.page?.nextCursor) return
    pending.current = controller
    setMore('loading')
    try {
      const page = await load(controller.signal, current.page.nextCursor)
      if (controller.signal.aborted) return
      setResult(previous => {
        if (previous?.key !== key || !previous.page) return previous
        const items = new Map(previous.page.items.map(item => [item.id, item]))
        page.items.forEach(item => items.set(item.id, item))
        return { key, page: { ...page, items: [...items.values()] } }
      })
      setMore('idle')
    } catch { if (!controller.signal.aborted) setMore('error') }
    finally { if (pending.current === controller) pending.current = null }
  }
  function updateItems(update: (items: T[]) => T[]) {
    setResult(previous => previous?.key === key && previous.page ? { ...previous, page: { ...previous.page, items: update(previous.page.items) } } : previous)
  }
  return { updateItems, items: current?.page?.items ?? [], isLoading: !current, hasError: !!current?.error, cursor: current?.page?.nextCursor, more, refresh, loadMore }
}
