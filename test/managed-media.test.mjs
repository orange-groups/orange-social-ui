import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { loadTs, hooks, deferred } from './support/harness.mjs'
function setup(uploadAsset) {
  const driver = hooks()
  const react = { ...driver.react, useSyncExternalStore: (_subscribe, snapshot) => snapshot() }
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': loadTs('src/lib/api-client.ts') })
  session.setSession({ accessToken: 'A', user: { id: 'A' } })
  const requests = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  const cancelled = []
  const hook = loadTs('src/features/media/useManagedMedia.ts', { react, '../../hooks/useAccountRequest': requests,
    './media.api': { uploadAsset, cancelAsset: async id => { cancelled.push(id) } } }, { crypto: { randomUUID }, DOMException }).useManagedMedia
  let media
  const render = (initial = []) => media = driver.render(() => hook(initial))
  return { render, get media() { return media }, cancelled, driver, session }
}
const file = name => ({ name, type: 'image/png', size: 16 })
test('managed uploads preserve arbitrary retained/new interleaving and cancel only uploaded selections', async () => {
  const env = setup(async (_file, _purpose, requestId) => ({ id: `asset:${requestId}`, type: 'image' }))
  env.render([{ id: 'retained', type: 'image' }]); env.media.attach([file('new')]); env.render()
  const newId = env.media.items[1].id
  env.media.move(newId, -1); env.render()
  const result = await env.media.upload(new AbortController().signal)
  assert.deepEqual(Array.from(result.mediaOrder), [`asset:${newId}`, 'retained'])
  assert.deepEqual(Array.from(result.mediaIds), ['retained'])
  await env.media.cancel(); assert.deepEqual(env.cancelled, [`asset:${newId}`]); env.driver.close()
})
test('partial retry reuses completed assets and request ids without duplicate upload', async () => {
  const calls = []; let fail = true
  const env = setup(async (selected, purpose, requestId) => {
    calls.push({ name: selected.name, purpose, requestId })
    if (selected.name === 'second' && fail) { fail = false; throw Error('lost connection') }
    return { id: `asset:${requestId}`, type: 'image' }
  })
  env.render(); env.media.attach([file('first'), file('second')]); env.render()
  await assert.rejects(env.media.upload(new AbortController().signal))
  const result = await env.media.upload(new AbortController().signal)
  assert.equal(result.assetIds.length, 2)
  assert.deepEqual(calls.map(c => c.name), ['first', 'second', 'second'])
  assert.ok(calls.every(call => call.purpose === 'post'))
  assert.equal(calls[1].requestId, calls[2].requestId)
  await env.media.upload(new AbortController().signal); assert.equal(calls.length, 3); env.driver.close()
})
test('aborted upload cannot add a late asset into subsequent submission', async () => {
  const late = deferred(); let calls = 0
  const env = setup(async () => { calls++; return calls === 1 ? late.promise : { id: 'retry', type: 'image' } })
  env.render(); env.media.attach([file('one')]); env.render()
  const controller = new AbortController(); const pending = env.media.upload(controller.signal)
  controller.abort(); late.resolve({ id: 'late', type: 'image' }); await assert.rejects(pending, { name: 'AbortError' })
  assert.deepEqual(Array.from((await env.media.upload(new AbortController().signal)).assetIds), ['retry']); env.driver.close()
})
test('invalid MIME, count and aggregate bytes reject before provider writes', () => {
  let uploads = 0; const env = setup(async () => { uploads++ }); env.render()
  for (const files of [[{ ...file('bad'), type: 'text/html' }], Array.from({ length: 5 }, (_, i) => file(String(i))), [{ ...file('huge'), type: 'video/mp4', size: 21 * 1024 * 1024 }]]) {
    env.media.attach(files); env.render(); assert.equal(env.media.invalid, true); assert.equal(env.media.items.length, 0)
  }
  assert.equal(uploads, 0); env.driver.close()
})
