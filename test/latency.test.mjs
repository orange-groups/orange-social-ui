import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './support/harness.mjs'

const { summarize } = loadTs('src/features/latency/hooks/useLatency.ts', {
  react: {}, '../api/latency.api': {},
})

test('latency statistics exclude errors and use nearest-rank p95', () => {
  const samples = Array.from({ length: 20 }, (_, i) => ({ result: { ms: 20 - i } }))
  const stats = summarize([...samples, { result: { error: 'timeout' } }])
  assert.equal(stats.mean, 10.5)
  assert.equal(stats.p95, 19)
  assert.equal(stats.min, 1)
  assert.equal(stats.max, 20)
  assert.equal(stats.count, 20)
  assert.equal(stats.errors, 1)
  assert.equal(summarize([]).mean, undefined)
  assert.equal(summarize([{ result: { error: 'timeout' } }]).p95, undefined)
})

test('latency probes validate the endpoint payload and disable caching', async () => {
  const { measure } = loadTs('src/features/latency/api/latency.api.ts', {
    '../../../lib/api-client': {
      ApiError: Error,
      apiRequest: async (_path, options) => {
        assert.equal(options.cache, 'no-store')
        return { status: 'ok' }
      },
    },
  }, { performance, AbortSignal })
  const signal = new AbortController().signal
  assert.ok((await measure('/health', signal)).ms >= 0)
  assert.ok((await measure('/public/posts', signal)).error)
})
