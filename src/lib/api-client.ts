let inMemoryAccessToken: string | null = null

export function getAccessToken(): string | null {
  return inMemoryAccessToken
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null
}

export class ApiError extends Error {
  readonly status: number
  readonly data?: unknown
  readonly code?: string
  readonly details?: unknown
  readonly retryAfter?: number

  constructor(message: string, status: number, data?: unknown, code?: string, details?: unknown, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.code = code
    this.details = details
    this.retryAfter = retryAfter
  }
}

export type WriteFailure = 'error' | { retryAfter: number }

export function writeFailure(error: unknown): WriteFailure {
  return error instanceof ApiError && error.status === 429 && error.retryAfter
    ? { retryAfter: error.retryAfter } : 'error'
}

export const API_BASE_URL = (import.meta.env.VITE_ORANGE_API_BASE_URL as string | undefined)
  ?? (import.meta.env.VITE_API_BASE_URL as string | undefined)
  ?? 'http://localhost:3000'

type RefreshHandler = () => Promise<string | null>

let refreshHandler: RefreshHandler | null = null

/** The auth feature registers how to get a new access token (POST /auth/refresh). */
export function setRefreshHandler(handler: RefreshHandler | null): void {
  refreshHandler = handler
}

// A 401 from these means wrong credentials or a dead session, not an expired access token
const SESSION_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout', '/auth/regis', '/auth/forgot-password', '/auth/reset-password']

async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (inMemoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`)
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`

  return fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  })
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await sendAuthenticated(path, init)

  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload: unknown = isJson ? await response.json() : undefined

  if (!response.ok) {
    if (isRecord(payload) && payload.success === false && isRecord(payload.error)) {
      const error = payload.error
      const seconds = Number(response.headers.get('Retry-After'))
      throw new ApiError(typeof error.message === 'string' ? error.message : `HTTP error ${response.status}`,
        response.status, payload, typeof error.code === 'string' ? error.code : undefined, error.details,
        Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : undefined)
    }
    throw new ApiError(`HTTP error ${response.status}`, response.status, payload)
  }

  if (response.status === 204 || response.status === 205 || init.method?.toUpperCase() === 'HEAD') return undefined as T
  if (!isRecord(payload) || payload.success !== true || !('data' in payload)) {
    throw new ApiError('Invalid API response format', response.status, payload, 'INVALID_RESPONSE')
  }
  return payload.data as T
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

async function sendAuthenticated(path: string, init: RequestInit): Promise<Response> {
  let response = await send(path, init)

  // Access token expired (15 min): get a new one from the refresh cookie once, then retry
  if (response.status === 401 && refreshHandler && !SESSION_PATHS.includes(path)) {
    const newAccessToken = await refreshHandler()
    if (newAccessToken) response = await send(path, init)
  }

  return response
}

/** Private media must stay on the configured API origin; never send credentials to a provider URL. */
export async function apiBlobRequest(path: string, signal: AbortSignal): Promise<Blob> {
  const base = new URL(API_BASE_URL || '/', window.location.origin)
  const url = new URL(path, `${base.href.replace(/\/$/, '')}/`)
  if (url.origin !== base.origin) throw new ApiError('Invalid media origin', 400)
  const response = await sendAuthenticated(url.href, { signal, cache: 'no-store' })
  if (!response.ok) throw new ApiError('Media is unavailable', response.status)
  return response.blob()
}
