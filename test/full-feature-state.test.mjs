import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { loadTs, hooks, deferred, flush } from './support/harness.mjs'
function runtime() {
  const driver=hooks(), react={...driver.react,useSyncExternalStore:(_subscribe,snapshot)=>snapshot()}
  const api=loadTs('src/lib/api-client.ts')
  const session=loadTs('src/features/auth/session.store.ts',{react,'../../lib/api-client':api})
  session.setSession({accessToken:'A',user:{id:'A'}})
  const request=loadTs('src/hooks/useAccountRequest.ts',{react,'../features/auth/session.store':session})
  const draft=loadTs('src/hooks/usePrivateDraft.ts',{react,'../features/auth/session.store':session})
  return {driver,react,api,session,request,draft}
}
test('follow ignores double clicks and late results from a previous account', async () => {
  const env = runtime()
  const pending = deferred()
  const calls = [], results = []
  const { useFollow } = loadTs('src/features/friends/hooks/useFollow.ts', {
    react: env.react,
    '../../../hooks/useAccountRequest': env.request,
    '../../../lib/api-client': env.api,
    '../relationship-store': { announceFollowChange: () => results.push('broadcast') },
    '../api/follows.api': { setFollowing: (id, follow, signal) => {
      calls.push({ id, follow, signal })
      return pending.promise
    } },
  })
  const render = () => env.driver.render(() => useFollow('B', summary => results.push(summary)))
  const first = render().update(true)
  await render().update(true)
  assert.equal(calls.length, 1)
  assert.equal(render().status, 'saving')
  env.session.setSession({ accessToken: 'C', user: { id: 'C' } })
  assert.ok(calls[0].signal.aborted)
  pending.resolve({ isFollowing: true, followerCount: 2, followingCount: 0 })
  await first
  assert.deepEqual(results, [])
  env.driver.close()
})

test('the API client surfaces the server cooldown on a 429 and keeps normal failures separate', async () => {
  const api = loadTs('src/lib/api-client.ts', {}, {
    fetch: async () => Response.json({ success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Wait' } },
      { status: 429, headers: { 'Retry-After': '15' } }),
  })
  await assert.rejects(api.apiRequest('/follows/id', { method: 'PUT' }), error => {
    assert.equal(error.status, 429)
    assert.equal(api.writeFailure(error).retryAfter, 15)
    return true
  })
  assert.equal(api.writeFailure(new Error('offline')), 'error')
})
test('post value subscription sees edits/delete/count without changing original props and keeps newest revision',()=>{
  const env=runtime(),snapshots=[]
  const react={...env.react,useSyncExternalStore:(_subscribe,snapshot)=>{const value=snapshot();snapshots.push(value);return value}}
  const state=loadTs('src/features/posts/post-state.ts',{react,'../auth/session.store':env.session})
  const original={id:'p',revision:1,content:'old',commentCount:0}
  assert.equal(state.usePostSnapshot(original),original)
  const edited={...original,revision:2,content:'edited'};state.publishPost(edited,'A')
  assert.equal(state.usePostSnapshot(original),edited)
  assert.equal(snapshots.at(-1),edited,'subscription snapshot itself must contain changed post, enabling React Compiler tracking')
  state.patchPostSnapshot(original,{commentCount:2},'A');assert.equal(state.usePostSnapshot(original).content,'edited');assert.equal(state.usePostSnapshot(original).commentCount,2)
  state.publishPost({...original,content:'stale'},'A');assert.equal(state.usePostSnapshot(original).content,'edited')
  state.removePostSnapshot('p','A');assert.equal(state.usePostSnapshot(original),null);assert.equal(snapshots.at(-1),null)
  env.driver.close()
})
test('private comment/chat drafts clear on account switch and stale account setter cannot write current memory',()=>{
  const env=runtime();let value=env.driver.render(()=>env.draft.usePrivateDraft('chat:B',''))
  value[1]('A secret draft');value=env.driver.render(()=>env.draft.usePrivateDraft('chat:B',''));assert.equal(value[0],'A secret draft')
  const oldSetter=value[1];env.session.setSession({accessToken:'B',user:{id:'B'}});oldSetter('late A')
  value=env.driver.render(()=>env.draft.usePrivateDraft('chat:B',''));assert.equal(value[0],'');env.driver.close()
})
test('saved state ignores late initial read after mutation and late mutation after account switch',async()=>{
  const env=runtime(),initial=deferred(),mutation=deferred()
  const saved=loadTs('src/features/saved/useSavedPost.ts',{react:env.react,'../../hooks/useAccountRequest':env.request,'../auth/session.store':env.session,'../friends':{useRelationshipRevision:()=>0},'./saved.api':{getSaved:()=>initial.promise,setSaved:()=>mutation.promise}})
  let current=env.driver.render(()=>saved.useSavedPost({postId:'p',initialSaved:false}));const pending=current.toggle();mutation.resolve({saved:true});await pending
  initial.resolve({saved:false});await flush();current=env.driver.render(()=>saved.useSavedPost({postId:'p',initialSaved:false}));assert.equal(current.saved,true)
  env.driver.close()
  const second=runtime(),late=deferred()
  const api=loadTs('src/features/saved/useSavedPost.ts',{react:second.react,'../../hooks/useAccountRequest':second.request,'../auth/session.store':second.session,'../friends':{useRelationshipRevision:()=>0},'./saved.api':{getSaved:()=>Promise.resolve({saved:false}),setSaved:()=>late.promise}})
  let hook=second.driver.render(()=>api.useSavedPost({postId:'p',initialSaved:false}));const changing=hook.toggle();second.session.setSession({accessToken:'B',user:{id:'B'}});late.resolve({saved:true});await changing
  hook=second.driver.render(()=>api.useSavedPost({postId:'p',initialSaved:false}));assert.equal(hook.saved,false);second.driver.close()
})
test('chat alerts skip old, repeated, outgoing and focused messages', async () => {
  const env = runtime(), alerts = []
  const realtime = { inboxRevision: 0, activePeer: { current: undefined } }
  let sequence = 1, senderId = 'B'
  const { useIncomingMessages } = loadTs('src/features/chat/hooks/useIncomingMessages.ts', {
    react: env.react,
    '../chat-context': { useChatRealtime: () => realtime },
    '../chat.api': { conversations: async () => ({ items: [{
      id: 'thread', peer: { id: 'B' }, unreadCount: 1,
      latestMessage: { sequence, senderId, id: `m${sequence}` },
    }] }) },
  }, { document: { hasFocus: () => true } })
  const enqueue = items => alerts.push(...items)
  async function sync() {
    realtime.inboxRevision++
    env.driver.render(() => useIncomingMessages(enqueue))
    await flush()
  }
  await sync()
  sequence++; await sync(); await sync()
  senderId = 'A'; sequence++; await sync()
  realtime.activePeer.current = 'B'; senderId = 'B'; sequence++; await sync()
  assert.deepEqual(alerts.map(alert => alert.id), ['m2'])
  env.driver.close()
})
function loadChatThread(env, api, realtime, relationship = () => 0) {
  realtime.activePeer = { current: undefined }
  const outbox = loadTs('src/features/chat/hooks/useChatOutbox.ts', {
    react: { ...env.react, useEffectEvent: fn => fn },
    '../../../hooks/useAccountRequest': env.request,
    '../../../hooks/usePrivateDraft': env.draft,
    '../../../lib/api-client': env.api,
    '../chat.api': api,
    '../chat-context': { useChatRealtime: () => realtime },
  }, { crypto: { randomUUID } })
  return loadTs('src/features/chat/useChatThread.ts', {
    react: env.react,
    '../../hooks/useAccountRequest': env.request,
    '../friends': { useRelationshipRevision: relationship },
    './chat-context': { useChatRealtime: () => realtime },
    './chat.api': api,
    './hooks/useChatOutbox': outbox,
  }, { document: { visibilityState: 'visible' }, window: { setInterval: () => 1 }, clearInterval() {} }).useChatThread
}
test('selected chat beyond first ten refreshes by peer, gets read/unfriend state and keeps incoming indication until visible',async()=>{
  const env=runtime();let relationship=0,remote={id:'old-thread-11',peer:{id:'B'},canSend:true,peerLastReadMessageId:null},incoming=[]
  const summaries=[],opens=[]
  const realtime={revision:0,connected:false,presence:()=>{},emitTyping:()=>{},changed:()=>{}}
  const initialMessage={id:'m1',sequence:1,senderId:'A',conversationId:remote.id,content:'old'}
  const hook=loadChatThread(env,{
    openChat:async peer=>{opens.push(peer);return{conversation:{...remote},canSend:remote.canSend}},
    conversations:async()=>({items:Array.from({length:10},(_,i)=>({id:`recent-${i}`}))}),
    messages:async(_id,_signal,options)=>({items:options.after?incoming:[initialMessage],nextCursor:null}),readMessages:async()=>({}),sendMessage:async()=>({}),
  },realtime,()=>relationship)
  const initial={...remote}
  const render=()=>env.driver.render(()=>hook(undefined,initial,value=>summaries.push(value)))
  render();await flush();await flush();let current=render();assert.equal(current.canSend,true);assert.deepEqual(opens,['B'])
  incoming=[{id:'m2',sequence:2,senderId:'B',conversationId:remote.id,content:'new'}];remote={...remote,canSend:false,peerLastReadMessageId:'m1'};relationship++;realtime.revision++
  render();await flush();await flush();current=render();assert.equal(current.canSend,false);assert.equal(current.conversation.peerLastReadMessageId,'m1');assert.equal(current.newCount,1);assert.equal(summaries.at(-1).canSend,false)
  await current.markRead('m1');current=render();assert.equal(current.newCount,1)
  await current.markRead('m2');current=render();assert.equal(current.newCount,0);assert.deepEqual(opens,['B','B']);env.driver.close()
})
test('socket send uses the same request ID for HTTP recovery and stops on account change', async () => {
  for (const scenario of ['ack', 'timeout', 'switched']) {
    const env = runtime(), sent = [], http = [], ack = deferred()
    const live = {
      connected: true, revision: 0, presence() {}, emitTyping() {}, changed() {},
      send: payload => { sent.push(payload); return ack.promise },
    }
    const useChatThread = loadChatThread(env, {
      openChat: async () => ({ conversation: null, canSend: true }),
      sendMessage: async (receiverId, id, content) => { http.push({ receiverId, id, content }); return { id, content, sequence: 1 } },
    }, live)
    const render = () => env.driver.render(() => useChatThread('B'))
    render()
    await flush()
    render().type(' hello ')
    const pending = render().send()
    assert.equal(sent.length, 1)
    const { requestId } = sent[0]
    assert.equal(render().items[0].id, requestId)
    if (scenario === 'switched') env.session.setSession({ accessToken: 'C', user: { id: 'C' } })
    ack.resolve(scenario === 'ack' ? { id: requestId, sequence: 1, content: 'hello' } : undefined)
    await pending
    assert.deepEqual(http, scenario === 'timeout' ? [{ receiverId: 'B', id: requestId, content: 'hello' }] : [])
    assert.deepEqual(Array.from(render().items, item => item.id), scenario === 'switched' ? [] : [requestId])
    env.driver.close()
  }
})
test('a failed quick like becomes a retryable draft and keeps the original request id', async () => {
  const env = runtime(), requests = []
  const realtime = { revision: 0, connected: false, presence() {}, emitTyping() {}, changed() {} }
  const useChatThread = loadChatThread(env, {
    openChat: async () => ({ conversation: null, canSend: true }),
    sendMessage: async (receiverId, requestId, content) => {
      requests.push({ receiverId, requestId, content })
      if (requests.length === 1) throw new Error('lost response')
      return { id: requestId, conversationId: 'c1', senderId: 'A', sequence: 1, content }
    },
  }, realtime)
  const render = () => env.driver.render(() => useChatThread('B'))
  render()
  await flush()
  await render().send('👍')
  assert.equal(render().draft, '👍')
  assert.equal(render().sendStatus, 'error')
  await flush()
  await render().send()
  assert.equal(requests[0].content, '👍')
  assert.deepEqual(requests[1], requests[0])
  assert.equal(render().items.length, 1)
  assert.equal(render().draft, '')
  env.driver.close()
})
test('chat renders immediately while opening, then sends in order while history is still loading', async () => {
  const env = runtime(), opened = deferred(), history = deferred(), started = deferred(), first = deferred()
  const sent = [], reads = []
  const useChatThread = loadChatThread(env, {
    openChat: () => opened.promise,
    messages: () => history.promise,
    readMessages: async (_, id) => reads.push(id),
    sendMessage: async (_, id, content) => {
      sent.push({ id, content })
      if (sent.length === 1) { started.resolve(); await first.promise }
      return { id, senderId: 'A', conversationId: 'c1', content, sequence: sent.length + 1 }
    },
  }, { revision: 0, presence() {}, emitTyping() {}, changed() {} })
  const render = () => env.driver.render(() => useChatThread('B'))
  render().type(' first ')
  const sending = render().send()
  const pending = render().items[0]
  assert.equal(pending.content, 'first')
  assert.equal(pending.delivery, 'sending')
  assert.equal(render().draft, '')
  assert.equal(sent.length, 0)
  opened.resolve({ conversation: { id: 'c1', peer: { id: 'B' } }, canSend: true })
  await started.promise
  assert.equal(render().status, 'loading')
  assert.equal(sent[0].id, pending.id)
  await render().markRead(pending.id)
  assert.equal(reads.length, 0)
  const second = render().send('👍')
  const like = render().items.at(-1)
  render().type('keep typing')
  assert.deepEqual(Array.from(render().items, m => m.content), ['first', '👍'])
  assert.equal(sent.length, 1)
  history.resolve({ items: [{ id: 'old', senderId: 'B', sequence: 1 }], nextCursor: null })
  await flush()
  assert.deepEqual(Array.from(render().items, m => m.id), ['old', pending.id, like.id])
  first.resolve()
  await Promise.all([sending, second])
  assert.deepEqual(sent.map(m => m.content), ['first', '👍'])
  assert.deepEqual(Array.from(render().items, m => m.sequence), [1, 2, 3])
  assert.equal(render().draft, 'keep typing')
  assert.equal(render().sendStatus, 'idle')
  env.driver.close()
})
test('chat history can acknowledge a local message before a lost send response', async () => {
  const env = runtime(), history = deferred(), post = deferred()
  const useChatThread = loadChatThread(env, {
    openChat: async () => ({ conversation: { id: 'c1', peer: { id: 'B' } }, canSend: true }),
    messages: () => history.promise,
    sendMessage: () => post.promise,
  }, { revision: 0, presence() {}, emitTyping() {}, changed() {} })
  const render = () => env.driver.render(() => useChatThread('B'))
  render()
  await flush()
  const sending = render().send('hello')
  const { id } = render().items[0]
  history.resolve({ items: [{ id, senderId: 'A', content: 'hello', sequence: 1 }], nextCursor: null })
  await flush()
  assert.equal(render().sendStatus, 'idle')
  post.reject(new Error('lost response'))
  await sending
  assert.equal(render().draft, '')
  assert.equal(render().items.length, 1)
  assert.equal(render().items[0].sequence, 1)
  env.driver.close()
})
test('chat keeps a newer draft when retrying or discarding a failed bubble', async () => {
  const env = runtime(), post = deferred(), ids = []
  const useChatThread = loadChatThread(env, {
    openChat: async () => ({ conversation: null, canSend: true }),
    sendMessage: (_, id) => { ids.push(id); return post.promise },
  }, { revision: 0, presence() {}, emitTyping() {}, changed() {} })
  const render = () => env.driver.render(() => useChatThread('B'))
  render()
  await flush()
  const sending = render().send('hello')
  render().type('next')
  post.reject(new Error('offline'))
  await sending
  const failed = render().items[0]
  assert.equal(failed.delivery, 'error')
  assert.equal(render().draft, 'next')
  await render().send(failed.content, failed.id)
  assert.deepEqual(ids, [failed.id, failed.id])
  assert.equal(render().items.length, 1)
  render().dismiss(failed.id)
  assert.equal(render().items.length, 0)
  assert.equal(render().draft, 'next')
  env.driver.close()
})
test('queued chat messages stay local if permission is denied or the account changes', async () => {
  for (const switchAccount of [false, true]) {
    const env = runtime(), opened = deferred(), sent = []
    const useChatThread = loadChatThread(env, {
      openChat: () => opened.promise,
      sendMessage: (_, id) => sent.push(id),
    }, { revision: 0, presence() {}, emitTyping() {}, changed() {} })
    const render = () => env.driver.render(() => useChatThread('B'))
    const sending = render().send('hello')
    assert.equal(render().items[0].delivery, 'sending')
    if (switchAccount) env.session.setSession({ accessToken: 'C', user: { id: 'C' } })
    opened.resolve({ conversation: null, canSend: switchAccount })
    await flush()
    if (switchAccount) assert.equal(render().items.length, 0)
    else {
      await sending
      assert.equal(render().canSend, false)
      assert.equal(render().items[0].delivery, 'error')
    }
    env.driver.close()
    await sending
    assert.equal(sent.length, 0)
  }
})
test('expanding quick chat during a send lets the new thread retry the interrupted request', async () => {
  const quick = runtime(), page = runtime(), first = deferred(), ids = []
  const drafts = new Map()
  const sharedDrafts = {
    usePrivateDraft: (key, fallback) => [drafts.get(key) ?? fallback, next => drafts.set(key, next)],
  }
  const api = {
    openChat: async () => ({ conversation: null, canSend: true }),
    sendMessage: async (_, id, content) => {
      ids.push(id)
      if (ids.length === 1) await first.promise
      return { id, senderId: 'A', content, sequence: 1 }
    },
  }
  const live = { revision: 0, presence() {}, emitTyping() {}, changed() {} }
  const quickHook = loadChatThread({ ...quick, draft: sharedDrafts }, api, live)
  const pageHook = loadChatThread({ ...page, draft: sharedDrafts }, api, live)
  const render = () => page.driver.render(() => pageHook('B'))
  quick.driver.render(() => quickHook('B'))
  await flush()
  const sending = quick.driver.render(() => quickHook('B')).send('hello')
  assert.equal(render().items[0].delivery, 'sending')
  quick.driver.close()
  first.resolve()
  await sending
  const failed = render().items[0]
  assert.equal(failed.delivery, 'error')
  await render().send(failed.content, failed.id)
  assert.deepEqual(ids, [failed.id, failed.id])
  assert.equal(render().items[0].sequence, 1)
  page.driver.close()
})
test('late chat reconciliation after account switch does not publish private conversation or messages',async()=>{
  const env=runtime(),opened=deferred(),summaries=[]
  const hook=loadChatThread(env,{openChat:()=>opened.promise,messages:async()=>{throw Error('must never request old account history')}},{revision:0,connected:false})
  const render=()=>env.driver.render(()=>hook('B',undefined,value=>summaries.push(value)))
  render();env.session.setSession({accessToken:'C',user:{id:'C'}});opened.resolve({conversation:{id:'privateA',peer:{id:'B'}},canSend:true});await flush();await flush()
  const current=render();assert.equal(current.conversation,null);assert.equal(current.items.length,0);assert.equal(summaries.length,0);env.driver.close()
})

test('recommended page preserves visible items on middle-page errors, requires refresh for expired session and rechecks relations in place',async()=>{
  const env=runtime();let relation=0,loads=0,failure=500,checks=[]
  const posts=loadTs('src/features/posts/api/posts.api.ts',{'../../../lib/api-client':{apiRequest:async(path,init)=>{
    assert.equal(path,'/posts/changes');assert.equal(init.method,'POST');assert.equal(init.signal.aborted,false)
    const {items,feed}=JSON.parse(init.body);assert.equal(feed,'recommended')
    checks.push(...items.map(item=>item.id));return {unchanged:items.filter(item=>item.id!=='lost'),updated:[]}
  }}})
  const hook=loadTs('src/features/feed/hooks/useFeedPage.ts',{react:env.react,'../../../lib/api-client':env.api,'../../auth':{useSession:env.session.useSession},'../../friends':{useRelationshipRevision:()=>relation},'../../posts/api/posts.api':posts,'../api/feed.api':{getRecommendedFeed:async(_signal,cursor)=>{loads++;if(cursor)throw new env.api.ApiError('page failed',failure);return{items:[{id:'keep'},{id:'lost'}],nextCursor:'session:2',hasMore:true,mode:'ranked'}},getFriendsFeed:async()=>{throw Error('wrong feed called')}}},{AbortSignal,setInterval:()=>1,clearInterval:()=>{},document:{visibilityState:'visible'}}).useFeedPage
  const render=()=>env.driver.render(()=>hook('recommended'))
  render();await flush();let page=render();assert.equal(page.feedMode,'ranked')
  await page.loadMore();page=render();assert.equal(page.more,'error');assert.equal(page.items.length,2)
  failure=409;await page.loadMore();page=render();assert.equal(page.more,'expired');const before=loads;await page.loadMore();assert.equal(loads,before)
  relation++;render();await flush();await flush();page=render();assert.deepEqual(Array.from(page.items,item=>item.id),['keep']);assert.equal(loads,before);assert.deepEqual(checks,['keep','lost'])
  page.refresh();render();await flush();page=render();assert.equal(loads,before+1);assert.equal(page.items.length,2);env.driver.close()
})
test('two save buttons share a write lock and ignore reads started during a write', async () => {
  const env = runtime(), saving = deferred(), stale = deferred()
  let calls = 0, reads = 0
  const { useSavedPost } = loadTs('src/features/saved/useSavedPost.ts', {
    react: env.react, '../../hooks/useAccountRequest': env.request,
    '../auth/session.store': env.session, '../friends': { useRelationshipRevision: () => 0 },
    './saved.api': {
      getSaved: () => ++reads === 1 ? Promise.resolve({ saved: false }) : stale.promise,
      setSaved: () => { calls++; return saving.promise },
    },
  })
  const render = (both = true) => env.driver.render(() => {
    const first = useSavedPost({ postId: 'post', initialSaved: false })
    return [first, both && useSavedPost({ postId: 'post', initialSaved: false })]
  })
  render(false)
  const task = render(false)[0].toggle()
  const other = render()[1]
  assert.equal(other.status, 'saving')
  await other.toggle()
  assert.equal(calls, 1)
  saving.resolve({ saved: true })
  await task
  stale.resolve({ saved: false })
  await flush()
  assert.ok(render().every(button => button.saved && button.status === 'idle'))
  env.driver.close()
})
test('returning to empty recommendations checks the existing session once', async () => {
  const env = runtime(), probes = []
  let loads = 0
  const { useFeedPage } = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: env.react, '../../../lib/api-client': env.api,
    '../../auth': { useSession: env.session.useSession }, '../../friends': { useRelationshipRevision: () => 0 },
    '../../posts/api/posts.api': {},
    '../api/feed.api': {
      getRecommendedFeed: async () => { loads++; return { items: [], nextCursor: null, sessionId: 'session' } },
      checkRecommendations: async id => { probes.push(id); return { hasNewPosts: true } },
    },
  }, { AbortSignal })
  const render = (enabled = true) => env.driver.render(() => useFeedPage('recommended', enabled))
  render()
  await flush()
  assert.equal(render().newPosts, false)
  render(false)
  render()
  await flush()
  assert.equal(render().newPosts, true)
  assert.deepEqual(probes, ['session'])
  assert.equal(loads, 1)
  env.driver.close()
})
test('a publish during refresh survives a late first page, preserving the cursor without duplicate posts', async () => {
  const env = runtime(), first = deferred()
  const created = { id: 'new', author: { id: 'A' } }
  const hook = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: env.react, '../../../lib/api-client': env.api,
    '../../auth': { useSession: env.session.useSession }, '../../friends': { useRelationshipRevision: () => 0 },
    '../../posts/api/posts.api': {},
    '../api/feed.api': { getRecommendedFeed: (_signal, cursor) => {
      if (!cursor) return first.promise
      assert.equal(cursor, 'cursor-2')
      return Promise.resolve({ items: [created, { id: 'last' }], nextCursor: null, hasMore: false })
    } },
  }, { AbortSignal, setInterval: () => 1, clearInterval() {} }).useFeedPage
  const render = () => env.driver.render(() => hook('recommended'))
  const composer = render()
  composer.refresh()
  render()
  composer.addPublished(created)
  assert.deepEqual(Array.from(render().items, p => p.id), ['new'])
  first.resolve({ items: [{ id: 'older' }, created], nextCursor: 'cursor-2', hasMore: true, mode: 'ranked' })
  await first.promise
  await flush()
  const current = render()
  assert.deepEqual(Array.from(current.items, p => p.id), ['new', 'older'])
  await current.loadMore()
  assert.deepEqual(Array.from(render().items, p => p.id), ['new', 'older', 'last'])
  env.driver.close()
})
test('actual ChatRealtimeProvider config aligns WebSocket transport, refreshes token, disconnects on switch and cleans listeners',()=>{
  const env=runtime(),events=new Map(),operations=[],dom=new Map();let options,origin
  const socket={connected:false,on(name,fn){events.set(name,fn);return this},connect(){operations.push('connect');return this},disconnect(){operations.push('disconnect');return this},removeAllListeners(){events.clear();operations.push('remove');return this}}
  const jsx=(type,props)=>({type,props})
  const Provider=loadTs('src/features/chat/ChatRealtime.tsx',{react:env.react,'react/jsx-runtime':{jsx,jsxs:jsx},'socket.io-client':{io:(value,config)=>{origin=value;options=config;return socket}},'../../lib/api-client':{API_BASE_URL:'http://localhost:4330',getAccessToken:env.api.getAccessToken},'../auth/session.store':env.session,'./chat-context':{ChatContext:{Provider:'ChatContext'}},'./typing-signal':loadTs('src/features/chat/typing-signal.ts')},{window:{location:{origin:'http://localhost:4318'},setInterval:()=>1},document:{visibilityState:'visible',addEventListener:(name,fn)=>dom.set(name,fn),removeEventListener:name=>dom.delete(name)},clearInterval:()=>{}}).ChatRealtimeProvider
  env.driver.render(()=>Provider({children:null}));assert.equal(origin,'http://localhost:4330/chat');assert.deepEqual(Array.from(options.transports),['websocket'])
  let auth;options.auth(value=>auth=value);assert.equal(auth.token,'A');env.session.setSession({accessToken:'A2',user:{id:'A'}});assert.deepEqual(operations,['connect','disconnect','connect'])
  options.auth(value=>auth=value);assert.equal(auth.token,'A2');env.session.setSession({accessToken:'B',user:{id:'B'}});assert.equal(operations.at(-1),'disconnect')
  env.driver.close();assert.equal(events.size,0);assert.equal(dom.size,0);assert.ok(operations.includes('remove'))
})
test('CROSS-08 account-keyed notification provider aborts late unread/list/page responses and removes socket/timer/listeners',async()=>{
  const env=runtime(),jsx=(type,props,key)=>({type,props,key})
  const Shell=loadTs('src/components/layout/AppShell.tsx',{
    react:env.react,'react/jsx-runtime':{jsx,jsxs:jsx},'react-i18next':{useTranslation:()=>({t:key=>key})},
    'react-router-dom':{Link:'Link',Outlet:'Outlet',useLocation:()=>({pathname:'/notifications',search:''})},
    '../../features/chat':{ChatRealtimeProvider:'Chat'},'../preferences/AppearanceControls':{AppearanceControls:'Appearance'},
    '../common/Brand':{},'../common/MemberAvatar':{},'../../features/feed/components/FeedIcon':{},'./app-shell.css':{},
    '../../features/feed/HomeFeedProvider':{HomeFeedProvider:'HomeFeedProvider'},
    './AppSidebar':{AppSidebar:'Sidebar'},'./AppRightRail':{AppRightRail:'Rail'},'../../features/friends':{RelationshipFeedback:'Feedback'},
    '../../features/auth':{useSession:env.session.useSession},'../../features/users':{UserSearchBar:'Search'},
    '../../features/notifications':{NotificationsBell:'Bell',NotificationsProvider:'Notifications'},'../../features/feed/feed.css':{},'../../styles/feature-controls.css':{}
  }).AppShell
  env.session.setSession({accessToken:'A',user:{id:'A',fullName:'Alice'}});assert.equal(Shell().key,'A')
  const mount=(old,phase)=>{
    const driver=hooks(),react={...driver.react,useSyncExternalStore:(_subscribe,snapshot)=>snapshot()},unread=deferred(),initial=deferred(),page=deferred(),signals=[],events=new Map(),dom=new Map();let disconnects=0,cleared=0,context
    const socket={active:false,connected:false,on(name,fn){events.set(name,fn)},off(name,fn){assert.equal(events.get(name),fn);events.delete(name)},connect(){},disconnect(){disconnects++}}
    const api={getUnreadCount:signal=>{signals.push(signal);return old?unread.promise:Promise.resolve({unreadCount:0})},getNotifications:(signal,{cursor})=>{signals.push(signal);return old?(cursor?page.promise:initial.promise):Promise.resolve({items:[],nextCursor:null})},markNotificationRead:async()=>{},markAllNotificationsRead:async()=>{}}
    const Provider=loadTs('src/features/notifications/components/NotificationsProvider.tsx',{react,'react/jsx-runtime':{jsx,jsxs:jsx},'../../friends':{useRelationshipRevision:()=>0},'../../../lib/api-client':env.api,'../../../lib/socket':{createNotificationsSocket:()=>socket},'../api/notifications.api':api,'../notifications-context':{NotificationsContext:{Provider:'Context'}},'./NotificationCenterToast':{NotificationCenterToast:()=>null}},{window:{setInterval:()=>1,clearInterval:()=>cleared++,addEventListener:(name,fn)=>dom.set(`w:${name}`,fn),removeEventListener:name=>dom.delete(`w:${name}`)},document:{visibilityState:'visible',addEventListener:(name,fn)=>dom.set(name,fn),removeEventListener:name=>dom.delete(name)}}).NotificationsProvider
    const inbox=loadTs('src/features/notifications/hooks/useNotificationsInbox.ts',{react,'../api/notifications.api':api,'../notifications-context':{useNotifications:()=>context}}).useNotificationsInbox
    const render=()=>driver.render(()=>{const provider=Provider({children:null});context=provider.props.value;return{provider,list:inbox()}})
    return{driver,render,unread,initial,page,signals,events,dom,get disconnects(){return disconnects},get cleared(){return cleared},phase}
  }
  for(const phase of ['initial','page']){
    const old=mount(true,phase);old.render()
    let paging
    if(phase==='page'){old.initial.resolve({items:[{id:'A-private-notice',content:'Alice secret'}],nextCursor:'next-A'});await flush();const before=old.render();assert.equal(before.list.items.length,1);paging=before.list.loadMore()}
    env.session.setSession({accessToken:'B',user:{id:'B',fullName:'Bob'}});assert.equal(Shell().key,'B');old.driver.close()
    assert.ok(old.signals.every(signal=>signal.aborted));assert.equal(old.events.size,0);assert.equal(old.dom.size,0);assert.equal(old.disconnects,1);assert.equal(old.cleared,1)
    const next=mount(false,phase);next.render();await flush();let current=next.render();assert.equal(current.provider.props.value.unreadCount,0);assert.equal(current.list.items.length,0)
    old.unread.resolve({unreadCount:99});old.initial.resolve({items:[{id:'A-late',content:'Alice secret'}],nextCursor:null});old.page.resolve({items:[{id:'A-late-page',content:'Alice secret page'}],nextCursor:null});if(paging)await paging;await flush()
    current=next.render();assert.equal(current.provider.props.value.unreadCount,0);assert.equal(current.list.items.length,0);next.driver.close()
    env.session.setSession({accessToken:'A',user:{id:'A',fullName:'Alice'}})
  }
  env.driver.close()
})
