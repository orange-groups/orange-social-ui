import assert from 'node:assert/strict'
import test from 'node:test'
import { deferred, flush, hooks, loadTs } from './support/harness.mjs'

function setup({ guest = false, delay } = {}) {
  const driver = hooks()
  const { react } = driver
  let user = guest ? null : { id: 'A' }
  const auth = { useSession: () => ({ user }) }
  const calls = [], timers = new Set()
  let atHome = false, following = 0, now = 0
  const load = mode => async (signal, cursor) => {
    calls.push({ mode, signal, cursor })
    if (cursor && delay && calls.length === 2) return delay.promise
    return cursor
      ? { items: [{ id: 'p1' }, { id: 'p2' }], nextCursor: 'page-3' }
      : { items: [{ id: 'p1' }], nextCursor: 'page-2' }
  }
  const hooksModule = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react, '../../auth': auth, '../../../lib/api-client': { ApiError: Error },
    '../../friends': { useRelationshipRevision: scope => scope === 'following' ? following : 0 },
    '../../posts/api/posts.api': {
      getPublicPosts: load('public'),
      checkFeedPosts: async (posts, mode, signal) => {
        calls.push({ mode: `check ${mode}`, signal })
        return new Map(posts.map(post => [post.id, post]))
      },
    },
    '../api/feed.api': { getRecommendedFeed: load('recommended'), getFriendsFeed: load('friends'), getFollowingFeed: load('following') },
  }, {
    AbortSignal, Date: { now: () => now },
    setInterval: fn => { timers.add(fn); return fn }, clearInterval: fn => timers.delete(fn),
  })
  const { HomeFeedProvider } = loadTs('src/features/feed/HomeFeedProvider.tsx', {
    react, 'react/jsx-runtime': { jsx: (_, props) => props.value },
    'react-router-dom': { useMatch: () => atHome },
    '../auth': auth, './hooks/useFeedPage': hooksModule, './home-feed-context': { HomeFeedContext: {} },
  })
  return {
    render(home = true) {
      atHome = home
      return driver.render(() => HomeFeedProvider({ children: null }))
    },
    calls, timers, changeFollow() { following++ }, switchUser() { user = { id: 'B' } }, advance() { now += 60_000 }, close: driver.close,
  }
}

test('returning from detail or profile retains the ordered pages and continues at the next cursor', async () => {
  const env = setup()
  env.render(false)
  assert.equal(env.calls.length, 0)
  env.render()
  await flush()
  await env.render().primary.loadMore()
  const cached = env.render().primary.items
  env.render(false)
  const back = env.render()
  assert.equal(back.primary.items, cached)
  assert.equal(back.primary.isLoading, false)
  assert.equal(back.primary.cursor, 'page-3')
  assert.deepEqual(env.calls.map(call => call.cursor), [undefined, 'page-2'])
  env.render(false).primary.addPublished({ id: 'own', author: { id: 'A' } })
  const again = env.render()
  assert.deepEqual(Array.from(again.primary.items, post => post.id), ['own', 'p1', 'p2'])
  await again.primary.loadMore()
  assert.equal(env.calls.at(-1).cursor, 'page-3')
  env.render().primary.refresh()
  env.render()
  assert.deepEqual(env.calls.map(call => call.cursor), [undefined, 'page-2', 'page-3', undefined])
  env.close()
})

test('leaving while appending cancels the request and keeps its cursor available on return', async () => {
  const delay = deferred(), env = setup({ delay })
  env.render()
  await flush()
  const pending = env.render().primary.loadMore()
  env.render(false)
  assert.equal(env.calls[1].signal.aborted, true)
  delay.resolve({ items: [{ id: 'late' }], nextCursor: null })
  await pending
  env.render()
  const back = env.render()
  assert.equal(back.primary.more, 'idle')
  assert.deepEqual(Array.from(back.primary.items, p => p.id), ['p1'])
  await back.primary.loadMore()
  assert.deepEqual(env.calls.map(call => call.cursor), [undefined, 'page-2', 'page-2'])
  env.close()
})

test('switching routes preserves the selected timeline without polling and isolates follow changes', async () => {
  const env = setup()
  env.render()
  await flush()
  for (const mode of ['friends', 'following']) {
    env.render().setMode(mode)
    env.render()
    await flush()
    assert.equal(env.timers.size, 0)
    await env.render()[mode].loadMore()
    env.render(false)
    assert.equal(env.timers.size, 0)
    const back = env.render()
    assert.equal(back.mode, mode)
    assert.equal(back[mode].cursor, 'page-3')
  }
  env.changeFollow()
  env.render(false)
  assert.equal(env.calls.length, 5)
  assert.equal(env.render().following.items.length, 0)
  await flush()
  env.render().setMode('recommended')
  assert.equal(env.render().primary.cursor, 'page-2')
  assert.deepEqual(env.calls.map(c => c.mode), ['recommended', 'friends', 'friends', 'following', 'following', 'following'])
  env.close()
  assert.equal(env.timers.size, 0)
})

test('guest navigation makes no requests and pagination rechecks only the public audience after 45s', async () => {
  const env = setup({ guest: true })
  env.render()
  await flush()
  env.render(false)
  env.advance()
  const back = env.render()
  assert.equal(env.calls.length, 1)
  await back.primary.loadMore()
  assert.deepEqual(env.calls.map(c => [c.mode, c.cursor]), [['public', undefined], ['public', 'page-2'], ['check public', undefined]])
  env.close()
})

test('the previous account cannot append a late page or expose a private post to the next account', async () => {
  const delay = deferred(), env = setup({ delay })
  env.render()
  await flush()
  const old = env.render().primary
  const pending = old.loadMore()
  env.switchUser()
  assert.equal(env.render().primary.items.length, 0)
  assert.equal(env.calls[1].signal.aborted, true)
  delay.resolve({ items: [{ id: 'private' }], nextCursor: null })
  await pending
  old.addPublished({ id: 'late', author: { id: 'A' } })
  await flush()
  assert.deepEqual(Array.from(env.render().primary.items, p => p.id), ['p1'])
  assert.deepEqual(env.calls.map(c => c.cursor), [undefined, 'page-2', undefined])
  env.close()
})

test('version checks omit content in requests, batch at 50 and reuse unchanged post objects', async () => {
  const calls = []
  const posts = Array.from({ length: 51 }, (_, i) => ({
    id: `p${i}`, revision: 1, content: 'old', commentCount: 0, reactionCount: 0, currentUserReaction: null,
  }))
  const { checkFeedPosts } = loadTs('src/features/posts/api/posts.api.ts', {
    '../../../lib/api-client': { apiRequest: async (path, init) => {
      const { items, feed } = JSON.parse(init.body)
      calls.push([path, items.length, feed])
      for (const item of items) assert.deepEqual(Object.keys(item), ['id', 'revision'])
      const unchanged = items.filter(({ id }) => !['p0', 'p1'].includes(id)).map(item => ({
        ...item, commentCount: item.id === 'p2' ? 3 : 0, reactionCount: 0, currentUserReaction: null,
      })).reverse()
      return { unchanged, updated: items[0].id === 'p0' ? [{ ...posts[0], content: 'new', revision: 2 }] : [] }
    } },
  })
  const signal = new AbortController().signal
  const visible = await checkFeedPosts(posts, 'recommended', signal)
  assert.equal(visible.get('p0').content, 'new')
  assert.equal(visible.has('p1'), false)
  assert.equal(visible.get('p2').commentCount, 3)
  assert.equal(visible.get('p50'), posts[50])
  await checkFeedPosts([posts[3]], 'public', signal)
  assert.deepEqual(calls, [
    ['/posts/changes', 50, 'recommended'], ['/posts/changes', 1, 'recommended'], ['/public/posts/changes', 1, undefined],
  ])
})

test('restoring a feed uses the post offset after a prepend and falls back to pixels if the post disappears', () => {
  const positions = { current: {} }
  let offset = 1000, exists = true, listener, isRechecking = false
  const window = {
    innerHeight: 800, location: { hash: '' }, scrollY: 0,
    scrollTo({ top }) { this.scrollY = top },
    addEventListener(_, fn) { listener = fn },
    removeEventListener(_, fn) { assert.equal(listener, fn); listener = undefined },
  }
  const card = {
    id: 'feed-post-p1',
    getBoundingClientRect: () => ({ top: offset - window.scrollY, bottom: offset + 200 - window.scrollY }),
  }
  const panel = {
    querySelectorAll: () => exists ? [card] : [],
    querySelector: selector => exists && selector === '#feed-post-p1' ? card : null,
  }
  function mount() {
    const driver = hooks()
    const { useFeedScroll } = loadTs('src/features/feed/hooks/useFeedScroll.ts', {
      react: { useLayoutEffect: driver.react.useEffect },
      '../home-feed-context': { useHomeFeed: () => ({ mode: 'recommended', positions, primary: { isRechecking } }) },
    }, { window, document: { querySelector: () => panel }, CSS: { escape: value => value } })
    driver.render(useFeedScroll)
    return driver.close
  }
  const leave = mount()
  window.scrollY = 970
  listener()
  leave()
  assert.equal(listener, undefined)
  window.scrollY = 0
  offset += 300
  isRechecking = true
  const cancelCheck = mount()
  assert.equal(window.scrollY, 0)
  cancelCheck()
  isRechecking = false
  const leaveAgain = mount()
  assert.equal(window.scrollY, 1270)
  assert.equal(card.getBoundingClientRect().top, 30)
  leaveAgain()
  exists = false
  window.scrollY = 0
  const cleanup = mount()
  assert.equal(window.scrollY, 1270)
  cleanup()
})

test('remounting saved buttons reuses a recent flag only for the same account and relationship state', async () => {
  let driver, account = 'A', relationship = 0, now = 0, reads = 0, onSession
  const { useSavedPost } = loadTs('src/features/saved/useSavedPost.ts', {
    react: {
      useSyncExternalStore: (_, get) => get(),
      useState: initial => driver.react.useState(initial),
      useEffect: (fn, deps) => driver.react.useEffect(fn, deps),
      useRef: value => driver.react.useRef(value),
    },
    '../../hooks/useAccountRequest': { useAccountRequest: () => {} },
    '../auth/session.store': {
      getSession: () => ({ user: { id: account } }),
      subscribeSession: listener => { onSession = listener },
    },
    '../friends': { useRelationshipRevision: () => relationship },
    './saved.api': { getSaved: async () => { reads++; return { saved: account === 'A' } } },
  }, { Date: { now: () => now } })
  async function mount() {
    driver = hooks()
    const state = driver.render(() => useSavedPost({ postId: 'p' }))
    await flush()
    driver.close()
    return state.saved
  }
  assert.equal(await mount(), undefined)
  assert.equal(await mount(), true)
  assert.equal(reads, 1)
  relationship++
  await mount()
  assert.equal(reads, 2)
  now += 45_000
  await mount()
  assert.equal(reads, 3)
  account = 'B'
  onSession()
  assert.equal(await mount(), undefined)
  assert.equal(await mount(), false)
  assert.equal(reads, 4)
})
