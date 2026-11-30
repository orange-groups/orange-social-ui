import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, hooks, deferred } from './support/harness.mjs'

for (const action of ['save', 'remove']) test(`late post ${action} after account switch cannot mutate current account snapshots`, async () => {
  const driver = hooks()
  const react = { ...driver.react, useSyncExternalStore: (_subscribe, snapshot) => snapshot() }
  const mutation = deferred()
  const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  session.setSession({ accessToken: 'A', user: { id: 'A' } })
  const state = loadTs('src/features/posts/post-state.ts', { react, '../auth/session.store': session })
  const post = { id: 'same-id', revision: 1, author: { id: 'A' }, content: 'public before edit', privacy: 'public' }
  const postsApi = loadTs('src/features/posts/api/posts.api.ts', { '../../../lib/api-client': { apiRequest: (_path, init) => init?.method === 'PATCH' || init?.method === 'DELETE' ? mutation.promise : Promise.resolve(post) } })
  const accountRequest = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  const useManagement = loadTs('src/features/posts/hooks/usePostManagement.ts', {
    react, '../../../hooks/useAccountRequest': accountRequest, '../../../lib/api-client': api, '../api/posts.api': postsApi, '../post-state': state,
    '../../auth/session.store': session, '../../auth': { useSession: session.useSession },
  }).usePostManagement
  const management = driver.render(() => useManagement(post))
  const pending = action === 'save' ? management.save({ revision: 1, content: 'A private draft', privacy: 'only_me' }) : management.remove()
  session.clearSession(); session.setSession({ accessToken: 'B', user: { id: 'B' } })
  mutation.resolve(action === 'save' ? { ...post, revision: 2, content: 'A private draft', privacy: 'only_me' } : { id: post.id, deleted: true })
  await pending
  assert.equal(state.usePostSnapshot(post), post, 'stale A mutation must not publish/remove in B post snapshot store')
  driver.close()
})

for (const action of ['save', 'remove']) test(`late post ${action} after unmount cannot publish snapshots`, async () => {
  const driver = hooks(); const react = { ...driver.react, useSyncExternalStore: (_subscribe, snapshot) => snapshot() }
  const api = loadTs('src/lib/api-client.ts'); const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  session.setSession({ accessToken: 'A', user: { id: 'A' } })
  const state = loadTs('src/features/posts/post-state.ts', { react, '../auth/session.store': session })
  const mutation = deferred(); const post = { id: 'same', revision: 1, content: 'before' }
  const accountRequest = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  const useManagement = loadTs('src/features/posts/hooks/usePostManagement.ts', { react, '../../../hooks/useAccountRequest': accountRequest,
    '../../../lib/api-client': api, '../api/posts.api': { updatePost: () => mutation.promise, deletePost: () => mutation.promise }, '../post-state': state }).usePostManagement
  const management = driver.render(() => useManagement(post)); const pending = action === 'save' ? management.save({ revision: 1 }) : management.remove()
  driver.close(); mutation.resolve({ ...post, revision: 2, content: 'late' }); await pending
  assert.equal(state.usePostSnapshot(post), post)
})

test('post snapshot store rejects direct publication/removal with stale account ownership', () => {
  const react = { useSyncExternalStore: (_subscribe, snapshot) => snapshot() }; const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  session.setSession({ accessToken: 'A', user: { id: 'A' } })
  const state = loadTs('src/features/posts/post-state.ts', { react, '../auth/session.store': session })
  const post = { id: 'same', revision: 1, content: 'public' }
  session.setSession({ accessToken: 'B', user: { id: 'B' } })
  state.publishPost({ ...post, revision: 2, content: 'A private' }, 'A'); assert.equal(state.usePostSnapshot(post), post)
  state.removePostSnapshot(post.id, 'A'); assert.equal(state.usePostSnapshot(post), post)
})
