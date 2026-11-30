import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, hooks, deferred, flush } from './support/harness.mjs'

const apiPath = 'src/lib/api-client.ts'
test('blob credentials stay on API origin, refresh exactly once, and preserve abort/no-store', async () => {
  const calls = []; let refreshes = 0
  const api = loadTs(apiPath, {}, { window: { location: { origin: 'http://localhost:4318' } }, fetch: async (url, init) => {
    calls.push({ url, init }); return calls.length === 1 ? new Response('', { status: 401 }) : new Response('bytes')
  } })
  api.setAccessToken('old')
  api.setRefreshHandler(async () => { refreshes++; api.setAccessToken('fresh'); return 'fresh' })
  const controller = new AbortController()
  assert.equal(await (await api.apiBlobRequest('/media/assets/id/content', controller.signal)).text(), 'bytes')
  assert.equal(refreshes, 1); assert.equal(calls.length, 2)
  assert.equal(calls[0].url, 'http://localhost:3000/media/assets/id/content')
  assert.equal(calls[0].init.headers.get('Authorization'), 'Bearer old')
  assert.equal(calls[1].init.headers.get('Authorization'), 'Bearer fresh')
  for (const call of calls) { assert.equal(call.init.cache, 'no-store'); assert.equal(call.init.signal, controller.signal); assert.equal(call.init.credentials, 'include') }
  await assert.rejects(api.apiBlobRequest('https://provider.invalid/private', controller.signal), error => error.status === 400)
  await assert.rejects(api.apiBlobRequest('//provider.invalid/private', controller.signal), error => error.status === 400)
  assert.equal(calls.length, 2)
})

test('blob unauthorized retry is bounded and abort is propagated', async () => {
  let calls = 0; const api = loadTs(apiPath, {}, { window: { location: { origin: 'http://localhost:4318' } }, fetch: async () => { calls++; return new Response('', { status: 401 }) } })
  api.setRefreshHandler(async () => 'still-expired')
  await assert.rejects(api.apiBlobRequest('/media/assets/id/content', new AbortController().signal), error => error.status === 401)
  assert.equal(calls, 2)
})

test('protected media masks previous account immediately, aborts late bytes, and revokes object URLs', async () => {
  const driver = hooks(); const pending = []; const revoked = []; let user = 'A'; let revision = 0
  const Component = loadTs('src/features/media/ProtectedMedia.tsx', {
    react: driver.react, 'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '../auth': { useSession: () => ({ user: { id: user } }) }, '../friends': { useRelationshipRevision: () => revision },
    '../../lib/api-client': { apiBlobRequest: (_url, signal) => { const task = deferred(); pending.push({ ...task, signal }); return task.promise } },
  }, { URL: { createObjectURL: () => 'blob:test', revokeObjectURL: value => revoked.push(value) } }).ProtectedMedia
  const render = () => driver.render(() => Component({ url: '/media/assets/id/content', alt: 'secret' }))
  assert.equal(render().type, 'span'); pending[0].resolve(new Blob(['A'])); await flush(); assert.equal(render().type, 'img')
  user = 'B'; assert.equal(render().type, 'span'); assert.equal(pending[0].signal.aborted, true); assert.deepEqual(revoked, ['blob:test'])
  revision++; render(); pending[1].resolve(new Blob(['stale'])); await flush(); assert.equal(render().type, 'span')
  pending[2].resolve(new Blob(['B'])); await flush(); assert.equal(render().type, 'img'); driver.close(); assert.equal(revoked.length, 2)
})

test('page loader deduplicates append, blocks duplicate loadMore, and masks/aborts account switch', async () => {
  const driver = hooks(); const jobs = []; const load = (signal, cursor) => { const task = deferred(); jobs.push({ ...task, signal, cursor }); return task.promise }
  const usePage = loadTs('src/hooks/usePagedResource.ts', { react: driver.react }).usePagedResource
  let key = 'A'; const render = () => driver.render(() => usePage(key, load))
  render(); jobs[0].resolve({ items: [{ id: '1', text: 'old' }], nextCursor: 'next' }); await flush()
  let value = render(); const one = value.loadMore(); const two = value.loadMore(); assert.equal(jobs.length, 2)
  jobs[1].resolve({ items: [{ id: '1', text: 'new' }, { id: '2' }], nextCursor: null }); await Promise.all([one, two])
  value = render(); assert.equal(JSON.stringify(value.items), JSON.stringify([{ id: '1', text: 'new' }, { id: '2' }]))
  key = 'B'; value = render(); assert.equal(value.items.length, 0); assert.equal(jobs[0].signal.aborted, true)
  jobs[2].resolve({ items: [{ id: 'B' }], nextCursor: null }); await flush(); assert.equal(render().items[0].id, 'B'); driver.close()
})
