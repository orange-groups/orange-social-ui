import test from 'node:test'
import assert from 'node:assert/strict'
import { deferred, hooks, loadTs } from './support/harness.mjs'

function verification() {
  const driver = hooks()
  const react = { ...driver.react, useSyncExternalStore: (_, snapshot) => snapshot() }
  const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  const login = id => session.setSession({ accessToken: id, user: { id, isEmailVerified: false } })
  login('A')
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
      assert.deepEqual(JSON.parse(options.body), { code: '012345' })
      return answer.promise
    } },
  })
  const hook = loadTs('src/features/auth/hooks/useEmailVerification.ts', {
    react, 'react-router-dom': { useLocation: () => ({ state: null }) },
    '../../../hooks/useAccountRequest': requests, '../../../lib/api-client': api,
    '../api/auth.api': auth, '../session.store': session,
  }, { AbortSignal, window: { setInterval: () => 1, clearInterval() {} } }).useEmailVerification
  return { render: () => driver.render(() => hook('A')), calls: () => calls, session, api, login, answer, driver }
}

test('verification validates six digits, honors send cooldown and applies a confirmed result once', async () => {
  const env = verification()
  await env.render().submit('verify')
  assert.equal(env.render().error, 'invalidCode')
  assert.equal(env.calls(), 0)
  await env.render().submit('send')
  assert.equal(env.render().seconds, 45)
  await env.render().submit('send')
  assert.equal(env.calls(), 1)
  env.render().changeCode('012 345')
  const first = env.render().submit('verify')
  await env.render().submit('verify')
  assert.equal(env.calls(), 2)
  assert.equal(env.session.getSession().user.isEmailVerified, false)
  env.answer.resolve({ isEmailVerified: true })
  await first
  assert.equal(env.session.getSession().user.isEmailVerified, true)
  env.driver.close()
})

test('a rejected code or a late response after switching accounts never marks the user verified', async () => {
  for (const switched of [false, true]) {
    const env = verification()
    env.render().changeCode('012345')
    const pending = env.render().submit('verify')
    if (switched) {
      env.login('B')
      env.answer.resolve({ isEmailVerified: true })
    } else env.answer.reject(new env.api.ApiError('Invalid', 400))
    await pending
    if (!switched) assert.equal(env.render().error, 'codeRejected')
    assert.equal(env.session.getSession().user.isEmailVerified, false)
    env.driver.close()
  }
})
