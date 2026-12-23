import test from 'node:test'
import assert from 'node:assert/strict'
import { flush, hooks, loadTs } from './support/harness.mjs'

const chat = loadTs('src/features/chat/chat-format.ts')

test('typing skips idle stops, coalesces rapid input and cancels queued updates on disconnect', () => {
  let now = 0, scheduled
  const { createTypingSignal } = loadTs('src/features/chat/typing-signal.ts', {}, {
    Date: { now: () => now },
    setTimeout: (fn, ms) => { scheduled = () => { now += ms; scheduled = undefined; fn() }; return 1 },
    clearTimeout: () => { scheduled = undefined },
  })
  const calls = []
  const signal = createTypingSignal((peer, typing) => calls.push([peer, typing, now]))
  signal.update('B', false)
  signal.update('B', true)
  signal.update('B', true)
  signal.update('B', false)
  signal.update('B', true)
  scheduled()
  assert.deepEqual(calls, [['B', true, 0]])
  signal.update('C', true)
  signal.update('B', false)
  scheduled()
  assert.deepEqual(calls, [['B', true, 0], ['B', false, 350], ['C', true, 700]])
  signal.update('C', false)
  signal.reset()
  assert.equal(scheduled, undefined)
  signal.update('C', true)
  assert.deepEqual(calls.at(-1), ['C', true, 700])
})

test('chat labels the first message, midnight and gaps of at least half an hour', () => {
  const at = time => ({ createdAt: `2026-09-07T${time}:00` })
  assert.ok(chat.startsTimeBlock(undefined, at('10:00')))
  assert.equal(chat.startsTimeBlock(at('10:00'), at('10:29')), false)
  assert.ok(chat.startsTimeBlock(at('10:00'), at('10:30')))
  assert.ok(chat.startsTimeBlock(at('23:59'), { createdAt: '2026-09-08T00:00:00' }))
})

test('chat search matches Vietnamese names without diacritics', () => {
  assert.equal(chat.searchText('  Đặng Minh Quân '), 'dang minh quan')
  assert.equal(chat.searchText('Đỗ @anh.ly'), 'do @anh.ly')
})

test('chat groups nearby messages from one sender and separates local days', () => {
  const first = { senderId: 'one', createdAt: '2026-09-07T23:58:00' }
  assert.ok(chat.continuesGroup(first, { ...first, createdAt: '2026-09-07T23:59:00' }))
  assert.equal(chat.continuesGroup(first, { ...first, senderId: 'two' }), false)
  assert.equal(chat.continuesGroup(first, { ...first, createdAt: '2026-09-08T00:01:00' }), false)
  assert.equal(chat.continuesGroup(first, { ...first, createdAt: '2026-09-07T23:53:00' }), false)
  assert.equal(chat.continuesGroup(first), false)
})

test('a visible load button waits for downward scroll near the end, once per cursor, with manual retry', () => {
  const driver = hooks()
  let top = 1150, calls = 0, listener
  const window = {
    innerHeight: 800, scrollY: 0,
    addEventListener: (_, fn) => { listener = fn },
    removeEventListener: (_, fn) => { if (fn === listener) listener = undefined },
  }
  const jsx = (type, props) => {
    if (type === 'button') props.ref.current = { getBoundingClientRect: () => ({ top }) }
    return { type, props }
  }
  const { FeedPagination } = loadTs('src/features/feed/components/FeedPagination.tsx', {
    react: { ...driver.react, useEffectEvent: fn => fn },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
  }, { window })
  const render = (cursor, status = 'idle') => driver.render(() => FeedPagination({
    cursor, status, loadMore: () => { calls++; return Promise.resolve() },
  }))
  const scroll = y => { window.scrollY = y; listener?.() }
  render('page2')
  scroll(10)
  top = 700
  scroll(5)
  assert.equal(calls, 0)
  scroll(12)
  scroll(15)
  render('page3')
  assert.equal(calls, 1)
  scroll(20)
  const retry = render('page3', 'error')
  scroll(22)
  assert.equal(calls, 2)
  retry.props.children[1].props.onClick()
  assert.equal(calls, 3)
  render('page4')
  driver.close()
  assert.equal(listener, undefined)
})

test('For You has no minute poll and rechecks old posts only on pagination after an idle interval', async () => {
  const driver = hooks()
  let time = 0
  const calls = []
  const { useFeedPage } = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: driver.react,
    '../../auth': { useSession: () => ({ user: { id: 'me' } }) },
    '../../friends': { useRelationshipRevision: () => 0 },
    '../../../lib/api-client': { ApiError: Error },
    '../../posts/api/posts.api': { checkFeedPosts: async (posts, mode) => {
      calls.push(`check ${mode}`)
      return new Map(posts.filter(post => post.id !== 'revoked').map(post => [post.id, post]))
    } },
    '../api/feed.api': { getRecommendedFeed: async (_, cursor) => {
      calls.push(cursor ?? 'initial')
      return { items: (cursor ? ['new'] : ['existing', 'revoked']).map(id => ({ id })), nextCursor: cursor ? null : 'next' }
    } },
  }, { AbortSignal, Date: { now: () => time }, setInterval: () => assert.fail('unexpected feed timer') })
  const render = () => driver.render(() => useFeedPage('recommended'))
  render()
  await flush()
  time = 65000
  assert.equal(render().items.length, 2)
  assert.deepEqual(calls, ['initial'])
  await render().loadMore()
  assert.deepEqual(calls, ['initial', 'next', 'check recommended'])
  assert.deepEqual(Array.from(render().items, item => item.id), ['existing', 'new'])
  driver.close()
})

test('home ignores quiet timer and focus checks but receives local and cross-tab friendship changes', () => {
  const callbacks = {}
  let broadcast, mode = 'changes', cleanup
  const { useRelationshipRevision, invalidateRelationships, announceFollowChange } = loadTs('src/features/friends/relationship-store.ts', {
    react: {
      createContext: () => ({}), useContext: () => mode,
      useSyncExternalStore: (subscribe, get) => { cleanup ??= subscribe(() => {}); return get() },
    },
  }, {
    window: {
      setInterval: fn => { callbacks.interval = fn }, clearInterval() {},
      addEventListener: (key, fn) => { callbacks[key] = fn }, removeEventListener() {},
    },
    document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
    BroadcastChannel: class { constructor() { broadcast = this } postMessage() {} close() {} },
  })
  assert.equal(useRelationshipRevision(), 0)
  callbacks.interval()
  callbacks.focus()
  assert.equal(useRelationshipRevision(), 0)
  invalidateRelationships()
  broadcast.onmessage()
  assert.equal(useRelationshipRevision(), 2)
  broadcast.onmessage({ data: 'following' })
  assert.equal(useRelationshipRevision('following'), 1)
  announceFollowChange()
  assert.equal(useRelationshipRevision('following'), 2, 'another route in this tab must invalidate the cached following feed')
  assert.equal(useRelationshipRevision('remote-following'), 1, 'do not reset list pagination on a local unfollow')
  assert.equal(useRelationshipRevision(), 2, 'following in another tab must not restart For You')
  mode = 'all'
  assert.equal(useRelationshipRevision(), 5)
  cleanup()
})

test('Following loads on selection and refreshes membership instead of retaining unfollowed public posts', async () => {
  const driver = hooks()
  let revision = 0
  const calls = []
  const { useFeedPage } = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: driver.react,
    '../../auth': { useSession: () => ({ user: { id: 'me' } }) },
    '../../friends': { useRelationshipRevision: scope => { assert.equal(scope, 'following'); return revision } },
    '../../../lib/api-client': { ApiError: Error },
    '../../posts/api/posts.api': { checkFeedPosts: () => assert.fail('a follow change requires a new first page') },
    '../api/feed.api': { getFollowingFeed: async (_, cursor) => {
      calls.push(cursor)
      return { items: revision ? [] : [{ id: 'public' }], nextCursor: null }
    } },
  }, { AbortSignal, setInterval: () => 1, clearInterval() {} })
  const render = (enabled = true) => driver.render(() => useFeedPage('following', enabled))
  render(false)
  assert.equal(calls.length, 0)
  render()
  await flush()
  assert.equal(render().items[0].id, 'public')
  revision++
  assert.equal(render().items.length, 0)
  await flush()
  assert.equal(render().items.length, 0)
  assert.deepEqual(calls, [undefined, undefined])
  driver.close()
})
