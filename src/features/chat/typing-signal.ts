// The gateway limits typing events per connection, including stop events.
const MIN_INTERVAL = 350
const REFRESH_INTERVAL = 1500

export function createTypingSignal(emit: (receiverId: string, isTyping: boolean) => void) {
  let active: string | undefined
  let target: string | undefined
  let last = -Infinity
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush() {
    timer = undefined
    if (!target && !active) return
    const now = Date.now()
    const elapsed = now - last
    if (target === active && elapsed < REFRESH_INTERVAL) return
    if (elapsed < MIN_INTERVAL) {
      timer = setTimeout(flush, MIN_INTERVAL - elapsed)
      return
    }
    last = now
    if (active && active !== target) {
      emit(active, false)
      active = undefined
      if (target) timer = setTimeout(flush, MIN_INTERVAL)
    } else if (target) {
      emit(target, true)
      active = target
    }
  }

  return {
    update(receiverId: string, isTyping: boolean) {
      if (!isTyping && receiverId !== target) return
      target = isTyping ? receiverId : undefined
      if (timer === undefined) flush()
    },
    reset() {
      if (timer !== undefined) clearTimeout(timer)
      timer = undefined
      active = target = undefined
      last = -Infinity
    },
  }
}
