import { useEffect, useRef } from 'react'
import { getSession, subscribeSession } from '../features/auth/session.store'

/** Every async result belongs to the mounted account which started the request. */
export function useAccountRequest() {
  const mounted = useRef(true)
  const controllers = useRef(new Set<AbortController>())
  useEffect(() => {
    mounted.current = true
    const userId = getSession().user?.id
    const abort = () => { controllers.current.forEach(controller => controller.abort()); controllers.current.clear() }
    const unsubscribe = subscribeSession(() => { if (getSession().user?.id !== userId) abort() })
    return () => { mounted.current = false; unsubscribe(); abort() }
  }, [])
  return () => {
    const userId = getSession().user?.id
    const controller = new AbortController()
    controllers.current.add(controller)
    return {
      userId,
      signal: controller.signal,
      cancel: () => { controller.abort(); controllers.current.delete(controller) },
      isCurrent: () => mounted.current && !!userId && !controller.signal.aborted && getSession().user?.id === userId,
      finish: () => { controllers.current.delete(controller) },
    }
  }
}
