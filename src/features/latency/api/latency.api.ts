import { ApiError, apiRequest } from '../../../lib/api-client'

export const PATHS = ['/health', '/public/posts'] as const
export type Probe = typeof PATHS[number]
export type Result = { ms: number; error?: never } | { ms?: never; error: string }

export async function measure(path: Probe, signal: AbortSignal): Promise<Result> {
  const timeout = AbortSignal.timeout(10000)
  const combined = AbortSignal.any([signal, timeout])
  const start = performance.now()
  try {
    const data = await apiRequest<unknown>(path, { signal: combined, cache: 'no-store' })
    const ms = performance.now() - start
    if (!data || typeof data !== 'object' || !(path === '/health'
      ? 'status' in data && data.status === 'ok'
      : 'items' in data && Array.isArray(data.items))) {
      return { error: 'Phản hồi không hợp lệ' }
    }
    return { ms }
  } catch (error) {
    if (timeout.aborted) return { error: 'Quá 10 giây' }
    if (error instanceof ApiError) return { error: `HTTP ${error.status}` }
    return { error: 'Lỗi kết nối hoặc CORS' }
  }
}
