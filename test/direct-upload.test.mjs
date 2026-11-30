import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { loadTs, deferred } from './support/harness.mjs'
class ApiError extends Error { constructor(message, status) { super(message); this.status = status } }
const selected = () => new Blob(['image bytes'], { type: 'image/png' })
const asset = { id: 'reserved', type: 'image', bytes: 11, status: 'uploaded' }
const prepared = (overrides = {}) => ({ assetId: asset.id, uploadUrl: 'https://api.cloudinary.com/v1_1/fixture/image/upload', fields: { public_id: 'managed/owner/id', type: 'authenticated', overwrite: 'false', signature: 'fixture', timestamp: '1' }, ...overrides })
function setup({ prepare = prepared(), fetch = async () => new Response('{}'), complete = async () => asset } = {}) {
  const requests = [], uploads = []
  const api = loadTs('src/features/media/media.api.ts', { '../../lib/api-client': { ApiError, apiRequest: async (path, init) => { requests.push({ path, init }); return path.endsWith('/prepare') ? prepare : complete() } } }, { fetch: async (...args) => { uploads.push(args); return fetch(...args) } })
  return { ...api, requests, uploads }
}
test('direct fetch omits cookies/auth, forwards signal and signed fields, completes empty JSON', async () => {
  const env = setup(), file = selected(), controller = new AbortController()
  assert.equal(await env.uploadAsset(file, 'post', 'request', controller.signal), asset)
  const [url, init] = env.uploads[0]
  assert.equal(url, prepared().uploadUrl); assert.equal(init.credentials, 'omit'); assert.equal(init.redirect, 'error'); assert.equal(init.signal, controller.signal)
  assert.equal(new Headers(init.headers).has('Authorization'), false); assert.equal(new Headers(init.headers).has('Cookie'), false)
  for (const [key, value] of Object.entries(prepared().fields)) assert.equal(init.body.get(key), value)
  assert.equal(init.body.get('file').size, file.size)
  assert.deepEqual(JSON.parse(env.requests[0].init.body), { requestId: 'request', purpose: 'post', type: 'image', bytes: 11 })
  assert.equal(env.requests[1].path, '/media/assets/reserved/complete'); assert.deepEqual(JSON.parse(env.requests[1].init.body), {})
})
test('forged destinations and resource type mismatch never receive a file', async () => {
  for (const uploadUrl of ['https://evil.invalid/upload', 'http://api.cloudinary.com/v1_1/f/image/upload', 'https://api.cloudinary.com.evil.invalid/v1_1/f/image/upload', 'https://user@api.cloudinary.com/v1_1/f/image/upload', 'https://api.cloudinary.com/v1_1/f/image/upload?x=1', 'https://api.cloudinary.com/v1_1/f/video/upload', 'https://api.cloudinary.com:444/v1_1/f/image/upload']) {
    const env = setup({ prepare: prepared({ uploadUrl }) }); await assert.rejects(env.uploadAsset(selected(), 'post', randomUUID(), new AbortController().signal)); assert.equal(env.uploads.length, 0); assert.equal(env.requests.length, 1)
  }
})
test('lost provider ack and overwrite rejection use authoritative completion', async () => {
  for (const fetch of [async () => { throw Error('lost ack') }, async () => new Response('{}', { status: 409 })]) {
    const env = setup({ fetch }); assert.equal(await env.uploadAsset(selected(), 'story', 'request', new AbortController().signal), asset); assert.equal(env.requests.length, 2)
  }
})
test('completion retry skips acknowledged upload and completed prepare skips provider', async () => {
  let attempts = 0
  const env = setup({ complete: async () => { if (++attempts === 1) throw Error('metadata unavailable'); return asset } }), file = selected(), signal = new AbortController().signal
  await assert.rejects(env.uploadAsset(file, 'post', 'request', signal)); assert.equal(await env.uploadAsset(file, 'post', 'request', signal), asset); assert.equal(env.uploads.length, 1)
  const ready = setup({ prepare: { asset } }); assert.equal(await ready.uploadAsset(file, 'post', 'request', signal), asset); assert.equal(ready.uploads.length, 0)
})
test('abort before prepare and during fetch rejects late success without completing', async () => {
  const first = setup(), aborted = new AbortController(); aborted.abort()
  await assert.rejects(first.uploadAsset(selected(), 'post', 'request', aborted.signal), { name: 'AbortError' }); assert.equal(first.requests.length, 0)
  const late = deferred(), controller = new AbortController(), env = setup({ fetch: () => late.promise }), uploading = env.uploadAsset(selected(), 'post', 'request', controller.signal)
  await Promise.resolve(); controller.abort(); late.resolve(new Response('{}')); await assert.rejects(uploading, { name: 'AbortError' }); assert.equal(env.requests.length, 1)
})
test('profile claims JSON asset ids and retries stable request id after lost claim ack', async () => {
  const uploads = [], claims = []; let fail = true
  const api = loadTs('src/features/social/api/profile.api.ts', {
    '../../../lib/api-client': { apiRequest: async (path, init) => { claims.push({ path, init }); if (fail) { fail = false; throw Error('lost claim ack') }; return { avatarUrl: '/published' } } },
    '../../media/media.api': { uploadAsset: async (...args) => { uploads.push(args); return asset } },
  }, { crypto: { randomUUID } })
  const file = selected(), signal = new AbortController().signal
  await assert.rejects(api.updateAvatar(file, signal)); await api.updateAvatar(file, signal); assert.equal(uploads[0][2], uploads[1][2]); assert.equal(uploads[0][1], 'avatar')
  await api.updateCover(file, signal); assert.equal(uploads[2][1], 'cover'); assert.notEqual(uploads[2][2], uploads[0][2])
  for (const claim of claims) { assert.deepEqual(JSON.parse(claim.init.body), { assetId: asset.id }); assert.equal(claim.init.signal, signal) }
  assert.equal(claims[0].path, '/profile/me/avatar'); assert.equal(claims[2].path, '/profile/me/cover')
})
