import test from 'node:test'
import assert from 'node:assert/strict'
import { deferred, hooks, loadTs } from './support/harness.mjs'

const id = '00000000-0000-4000-8000-00000000000a'
const token = `${id}.${'a'.repeat(64)}`

function verification(input = token) {
  const driver = hooks()
  const react = { ...driver.react, useSyncExternalStore: (_, snapshot) => snapshot() }
  const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  const login = id => session.setSession({ accessToken: id, user: { id, isEmailVerified: false } })
  login(id)
  const requests = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  let calls = 0
  const answer = deferred()
  const auth = loadTs('src/features/auth/api/auth.api.ts', {
    '../session.store': session,
    '../../../lib/api-client': { ...api, apiRequest: (path, options) => {
      calls++
      assert.equal(options.method, 'POST')
      assert.equal(options.signal.aborted, false)
      if (path === '/auth/verify-email/request') {
        assert.deepEqual(JSON.parse(options.body), {})
        return Promise.resolve({ status: 'cooldown', retryAfterSeconds: 45 })
      }
      assert.equal(path, '/auth/verify-email')
      assert.deepEqual(JSON.parse(options.body), { token })
      return answer.promise
    } },
  })
  const hook = loadTs('src/features/auth/hooks/useEmailVerification.ts', {
    react, 'react-router-dom': { useLocation: () => ({ state: null }) },
    '../../../hooks/useAccountRequest': requests, '../../../lib/api-client': api,
    '../api/auth.api': auth, '../session.store': session,
  }, { AbortController, AbortSignal, window: { setInterval: () => 1, clearInterval() {} } })
  return { render: () => driver.render(() => hook.useConfirmEmail(input)), request: () => driver.render(() => hook.useEmailVerification(id)), calls: () => calls, session, api, login, answer, driver }
}

test('verification link requests respect cooldown', async () => {
  const env = verification()
  await env.request().send()
  assert.equal(env.request().seconds, 45)
  await env.request().send()
  assert.equal(env.calls(), 1)
  env.driver.close()
})

test('rejects OTPs and malformed links before sending', async () => {
  const env = verification('012345')
  await env.render().confirm()
  assert.equal(env.render().status, 'rejected')
  assert.equal(env.calls(), 0)
  env.driver.close()
})

test('opening the page does not consume the link; confirming twice sends once', async () => {
  const env = verification()
  assert.equal(env.render().status, 'ready')
  assert.equal(env.calls(), 0)
  const first = env.render().confirm()
  await env.render().confirm()
  assert.equal(env.calls(), 1)
  assert.equal(env.session.getSession().user.isEmailVerified, false)
  env.answer.resolve({ isEmailVerified: true, userId: id })
  await first
  assert.equal(env.session.getSession().user.isEmailVerified, true)
  env.driver.close()
})

test('a rejected link or a late response after switching accounts never marks the user verified', async () => {
  for (const switched of [false, true]) {
    const env = verification()
    const pending = env.render().confirm()
    if (switched) {
      env.login('B')
      env.answer.resolve({ isEmailVerified: true, userId: id })
    } else env.answer.reject(new env.api.ApiError('Invalid', 400))
    await pending
    if (!switched) assert.equal(env.render().status, 'rejected')
    assert.equal(env.session.getSession().user.isEmailVerified, false)
    env.driver.close()
  }
})
