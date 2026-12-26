import { useEffect, useRef, useState } from 'react'
import { measure, PATHS, type Probe, type Result } from '../api/latency.api'

export type Sample = { path: Probe; round: number; result: Result }

export function summarize(samples: Sample[]) {
  const times = samples.flatMap(s => s.result.ms === undefined ? [] : [s.result.ms]).sort((a, b) => a - b)
  return {
    count: times.length,
    errors: samples.length - times.length,
    mean: times.length ? times.reduce((a, b) => a + b, 0) / times.length : undefined,
    p95: times[Math.ceil(times.length * 0.95) - 1],
    min: times[0],
    max: times.at(-1),
  }
}

export function useLatency() {
  const active = useRef<AbortController | null>(null)
  const [samples, setSamples] = useState<Sample[]>([])
  const [status, setStatus] = useState('Chưa đo')
  const [isRunning, setRunning] = useState(false)
  useEffect(() => () => active.current?.abort(), [])

  function stop() {
    active.current?.abort()
    active.current = null
    setRunning(false)
    setStatus('Đã dừng · Kết quả một phần')
  }

  async function start(rounds: number) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setRunning(true)
    setSamples([])
    const warmup = rounds === 30 ? 5 : 0
    try {
      for (let i = 1 - warmup; i <= rounds; i++) {
        for (const path of PATHS) {
          setStatus(`${i <= 0 ? `Khởi động ${warmup + i}/${warmup}` : `Lượt ${i}/${rounds}`} · ${path}`)
          const result = await measure(path, controller.signal)
          if (controller.signal.aborted) return
          if (i > 0) setSamples(prev => [...prev, { path, round: i, result }])
          if (result.error && (i <= 0 || result.error === 'HTTP 429')) {
            setStatus(`Đã dừng tại ${path}: ${result.error}`)
            return
          }
        }
      }
      setStatus(`Đã chạy ${rounds} lượt mỗi API`)
    } finally {
      if (active.current === controller) {
        active.current = null
        setRunning(false)
      }
    }
  }
  return { samples, status, isRunning, start, stop }
}
