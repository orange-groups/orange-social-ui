import test from 'node:test'
import assert from 'node:assert/strict'
import { deferred, flush, hooks, loadTs } from './support/harness.mjs'

test('block API uses the signed-in account, encoded paths and bounded cursor pages', async () => {
  const calls = []
  const signal = new AbortController().signal
  const api = loadTs('src/features/friends/api/blocks.api.ts', {
    '../../../lib/api-client': { apiRequest(path, options) {
      assert.equal(options.signal, signal)
      calls.push([options.method ?? 'GET', path])
    } },
  }, { URLSearchParams })
  await api.setBlocked('a/b', true, signal)
  await api.getBlockedUsers(signal)
  await api.getBlockedUsers(signal, 'a+b=')
  await api.setBlocked('a/b', false, signal)
  assert.deepEqual(calls, [
    ['PUT', '/blocks/a%2Fb'], ['GET', '/blocks'], ['GET', '/blocks?cursor=a%2Bb%3D'], ['DELETE', '/blocks/a%2Fb'],
  ])
})

function blockSetup(setBlocked) {
  const driver = hooks()
  const react = { ...driver.react, useSyncExternalStore: (_subscribe, snapshot) => snapshot() }
  const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  session.setSession({ accessToken: 'A', user: { id: 'A' } })
  const request = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  const events = []
  const { useBlock } = loadTs('src/features/friends/hooks/useBlock.ts', {
    react,
    '../../../hooks/useAccountRequest': request,
    '../../../lib/api-client': api,
    '../api/blocks.api': { setBlocked },
    '../relationship-store': { announceBlockChange: () => events.push('refresh') },
  })
  return { driver, session, events, render: (blocked = true) => driver.render(() => useBlock('B', blocked, () => events.push('success'))) }
}

test('blocking submits once, refreshes after success and ignores responses after account changes', async () => {
  for (const switchUser of [false, true]) {
    const pending = deferred()
    const calls = []
    const env = blockSetup((id, blocked, signal) => {
      calls.push({ id, blocked, signal })
      return pending.promise
    })
    const first = env.render().confirm()
    await env.render().confirm()
    assert.equal(calls.length, 1)
    assert.equal(calls[0].id, 'B')
    assert.equal(calls[0].blocked, true)
    assert.equal(env.render().status, 'saving')
    assert.deepEqual(env.events, [])
    if (switchUser) env.session.setSession({ accessToken: 'C', user: { id: 'C' } })
    assert.equal(calls[0].signal.aborted, switchUser)
    pending.resolve({ userId: 'B', blocked: true })
    await first
    assert.deepEqual(env.events, switchUser ? [] : ['success', 'refresh'])
    env.driver.close()
  }
})

test('failed unblock keeps the dialog open and allows retry', async () => {
  let attempts = 0
  const env = blockSetup(async (id, blocked) => {
    assert.equal(blocked, false)
    if (++attempts === 1) throw new Error('Offline')
    return { userId: id, blocked }
  })
  await env.render(false).confirm()
  assert.equal(env.render(false).status, 'error')
  assert.deepEqual(env.events, [])
  await env.render(false).confirm()
  assert.deepEqual(env.events, ['success', 'refresh'])
  env.driver.close()
})

test('local, cross-tab and socket changes invalidate every audience without a broadcast loop', () => {
  const sent = []
  let channel, cleanup
  const store = loadTs('src/features/friends/relationship-store.ts', {
    react: {
      createContext: () => ({}), useContext: () => 'all',
      useSyncExternalStore: (subscribe, get) => { cleanup ??= subscribe(() => {}); return get() },
    },
  }, {
    window: { setInterval() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {} },
    document: { addEventListener() {}, removeEventListener() {} },
    BroadcastChannel: class {
      constructor() { channel = this }
      postMessage(data) { sent.push(data) }
      close() {}
    },
  })
  const check = revision => {
    for (const scope of [undefined, 'blocks', 'changes', 'following', 'remote-following'])
      assert.equal(store.useRelationshipRevision(scope), revision)
  }
  check(0)
  store.announceBlockChange()
  check(1)
  channel.onmessage({ data: 'blocks' })
  check(2)
  store.refreshBlockAccess()
  check(3)
  assert.deepEqual(sent, ['blocks'])
  cleanup()
})

test('quick chat rechecks minimized contacts, ignores older checks and closes a revoked conversation', async () => {
  const driver = hooks()
  let access = 0
  const calls = []
  const { useQuickChat } = loadTs('src/features/chat/hooks/useQuickChat.ts', {
    react: driver.react,
    '../../friends': { useRelationshipRevision: () => access },
    '../chat.api': { openChat: (id, signal) => {
      const check = deferred()
      calls.push({ id, signal, check })
      return check.promise
    } },
  })
  const render = () => driver.render(useQuickChat)
  render().select({ id: 'B' })
  render().setMinimized(true)
  access++
  render()
  calls[0].check.resolve({ conversation: { id: 'existing' }, canSend: false })
  await flush()
  assert.equal(render().selected.id, 'B')
  assert.equal(render().isMinimized, true)
  access++
  render()
  render().select({ id: 'C' })
  render()
  assert.ok(calls[1].signal.aborted)
  calls[1].check.resolve({ conversation: null, canSend: false })
  await flush()
  assert.equal(render().selected.id, 'C')
  access++
  render()
  calls[2].check.resolve({ conversation: null, canSend: false })
  await flush()
  assert.equal(render().selected, undefined)
  driver.close()
})

test('an open comment panel masks the previous author immediately on a block, even if the reload fails', async () => {
  const driver = hooks(), reload = deferred()
  let access = 0
  const { usePostComments } = loadTs('src/features/posts/hooks/usePostComments.ts', {
    react: driver.react,
    '../../../hooks/useAccountRequest': { useAccountRequest: () => () => {} },
    '../../../hooks/usePrivateDraft': { usePrivateDraft: () => ['', () => {}] },
    '../../../lib/api-client': {},
    '../post-state': {},
    '../../friends': { useRelationshipRevision: () => access },
    '../api/post-comments.api': {
      getPostComments: () => access ? reload.promise : Promise.resolve({ items: [{ id: 'previous' }], nextCursor: null }),
    },
  })
  const render = () => driver.render(() => usePostComments({ id: 'shared' }, true)).state
  render()
  await flush()
  assert.equal(render().items.length, 1)
  access++
  assert.equal(render().status, 'loading')
  reload.reject(new Error('offline'))
  await flush()
  assert.equal(render().status, 'error')
  assert.equal(render().items, undefined)
  driver.close()
})
