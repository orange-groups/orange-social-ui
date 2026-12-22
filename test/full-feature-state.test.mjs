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
  await flush()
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
test('selected chat beyond first ten refreshes by peer, gets read/unfriend state and keeps incoming indication until visible',async()=>{
  const env=runtime();let relationship=0,remote={id:'old-thread-11',peer:{id:'B'},canSend:true,peerLastReadMessageId:null},incoming=[]
  const summaries=[],opens=[]
  const realtime={revision:0,connected:false,presence:()=>{},emitTyping:()=>{},changed:()=>{}}
  const initialMessage={id:'m1',sequence:1,senderId:'A',conversationId:remote.id,content:'old'}
  const hook=loadTs('src/features/chat/useChatThread.ts',{react:env.react,'../../hooks/useAccountRequest':env.request,'../../hooks/usePrivateDraft':env.draft,'../friends':{useRelationshipRevision:()=>relationship},'./chat-context':{useChatRealtime:()=>realtime},'./chat.api':{
    openChat:async peer=>{opens.push(peer);return{conversation:{...remote},canSend:remote.canSend}},
    conversations:async()=>({items:Array.from({length:10},(_,i)=>({id:`recent-${i}`}))}),
    messages:async(_id,_signal,options)=>({items:options.after?incoming:[initialMessage],nextCursor:null}),readMessages:async()=>({}),sendMessage:async()=>({}),
  }},{crypto:{randomUUID},document:{visibilityState:'visible'},window:{setInterval:()=>1},clearInterval:()=>{}}).useChatThread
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
    const { useChatThread } = loadTs('src/features/chat/useChatThread.ts', {
      react: env.react, '../../hooks/useAccountRequest': env.request, '../../hooks/usePrivateDraft': env.draft,
      '../friends': { useRelationshipRevision: () => 0 }, './chat-context': { useChatRealtime: () => live },
      './chat.api': {
        openChat: async () => ({ conversation: null, canSend: true }),
        sendMessage: async (receiverId, id, content) => { http.push({ receiverId, id, content }); return { id, content, sequence: 1 } },
      },
    }, { crypto: { randomUUID }, window: { setInterval: () => 1 }, clearInterval() {} })
    const render = () => env.driver.render(() => useChatThread('B'))
    render()
    await flush()
    render().type(' hello ')
    const pending = render().send()
    assert.equal(sent.length, 1)
    const { requestId } = sent[0]
    if (scenario === 'switched') env.session.setSession({ accessToken: 'C', user: { id: 'C' } })
    ack.resolve(scenario === 'ack' ? { id: requestId, sequence: 1, content: 'hello' } : undefined)
    await pending
    assert.deepEqual(http, scenario === 'timeout' ? [{ receiverId: 'B', id: requestId, content: 'hello' }] : [])
    assert.deepEqual(Array.from(render().items, item => item.id), scenario === 'switched' ? [] : [requestId])
    env.driver.close()
  }
})

test('late chat reconciliation after account switch does not publish private conversation or messages',async()=>{
  const env=runtime(),opened=deferred(),summaries=[]
  const hook=loadTs('src/features/chat/useChatThread.ts',{react:env.react,'../../hooks/useAccountRequest':env.request,'../../hooks/usePrivateDraft':env.draft,'../friends':{useRelationshipRevision:()=>0},'./chat-context':{useChatRealtime:()=>({revision:0,connected:false})},'./chat.api':{openChat:()=>opened.promise,messages:async()=>{throw Error('must never request old account history')}}},{document:{visibilityState:'visible'}}).useChatThread
  const render=()=>env.driver.render(()=>hook('B',undefined,value=>summaries.push(value)))
  render();env.session.setSession({accessToken:'C',user:{id:'C'}});opened.resolve({conversation:{id:'privateA',peer:{id:'B'}},canSend:true});await flush();await flush()
  const current=render();assert.equal(current.conversation,null);assert.equal(current.items.length,0);assert.equal(summaries.length,0);env.driver.close()
})

test('story retries reuse the same upload and publish IDs after transient failures', async () => {
  const env = runtime(), uploads = [], publications = [], created = []
  const { useStoryDraft } = loadTs('src/features/stories/hooks/useStoryDraft.ts', {
    react: env.react,
    '../../../lib/api-client': env.api,
    '../../../hooks/useAccountRequest': env.request,
    '../../media/media.api': {
      uploadAsset: async (_file, purpose, id) => {
        uploads.push({ purpose, id })
        if (uploads.length === 1) throw new env.api.ApiError('metadata unavailable', 502)
        return { id: 'completed-asset' }
      },
    },
    '../stories.api': {
      createStory: async (assetId, _caption, _audience, id) => {
        publications.push({ assetId, id })
        if (publications.length === 1) throw new Error('lost response')
        return { id }
      },
    },
  }, { crypto: { randomUUID } })
  const render = () => env.driver.render(() => useStoryDraft(item => created.push(item)))
  render().choose(new Blob(['photo'], { type: 'image/png' }))
  await render().publish()
  assert.equal(render().stage, 'failed')
  await render().publish()
  assert.equal(render().stage, 'failed')
  await render().publish()
  assert.equal(uploads.length, 2)
  assert.equal(uploads[0].purpose, 'story')
  assert.deepEqual(uploads[0], uploads[1])
  assert.equal(publications.length, 2)
  assert.equal(publications[0].assetId, 'completed-asset')
  assert.deepEqual(publications[0], publications[1])
  assert.notEqual(uploads[0].id, publications[0].id)
  assert.deepEqual(created, [{ id: publications[0].id }])
  env.driver.close()
})

test('story view starts only after image load in visible focused tab, never owner, and listeners clean up',async()=>{
  for(const author of ['B','A']) {
    const env=runtime(),listeners=new Map(),windowListeners=new Map();let visibility='hidden',focused=false,views=0,viewed=0
    const document={get hidden(){return visibility !== 'visible'},hasFocus:()=>focused,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}}
    const window={setInterval:()=>1,setTimeout:()=>2,addEventListener:(name,fn)=>windowListeners.set(name,fn),removeEventListener:(name,fn)=>{if(windowListeners.get(name)===fn)windowListeners.delete(name)}}
    const { useStoryViewer }=loadTs('src/features/stories/hooks/useStoryViewer.ts',{
      react:{...env.react,useEffectEvent:fn=>fn},'../../../lib/api-client':env.api,
      '../../friends': { useRelationshipRevision: () => 0 },
      './useStoryImage':{useStoryImage:path=>path && {src:'blob:test'}},
      '../stories.api':{
        story:async()=>({id:'story',author:{id:author},mediaUrl:'/media/assets/a/content',expiresAt:new Date(Date.now()+60000).toISOString()}),
        viewStory:async()=>{views++},
      },
    },{document,window,clearInterval:()=>{},clearTimeout:()=>{}})
    const render=()=>env.driver.render(()=>useStoryViewer('story','A',()=>viewed++,()=>{}))
    render();await flush();assert.equal(render().image,undefined);assert.equal(views,0)
    visibility='visible';listeners.get('visibilitychange')();await flush()
    const slide=render();assert.equal(slide.image.src,'blob:test');assert.equal(views,0)
    slide.onLoad();render();assert.equal(views,0)
    focused=true;windowListeners.get('focus')();await flush();render();await flush();render()
    assert.equal(views,author==='A'?0:1);assert.equal(viewed,author==='A'?0:1)
    windowListeners.get('focus')();await flush();render();assert.equal(views,author==='A'?0:1)
    env.driver.close();assert.equal(listeners.size,0);assert.equal(windowListeners.size,0)
  }
})
test('an open story is masked until a relationship change is rechecked', async () => {
  const env = runtime(), check = deferred()
  let revision = 0
  const { useStoryViewer } = loadTs('src/features/stories/hooks/useStoryViewer.ts', {
    react: { ...env.react, useEffectEvent: fn => fn },
    '../../../lib/api-client': env.api,
    '../../friends': { useRelationshipRevision: () => revision },
    './useStoryImage': { useStoryImage: () => ({ src: 'blob:story' }) },
    '../stories.api': {
      story: async () => revision ? check.promise : {
        id: 's', author: { id: 'B' }, expiresAt: new Date(Date.now() + 60000).toISOString(),
      },
    },
  }, {
    window: { setTimeout: () => 1, setInterval: () => 2, addEventListener() {}, removeEventListener() {} },
    document: { hidden: false, hasFocus: () => true, addEventListener() {}, removeEventListener() {} },
    clearInterval() {}, clearTimeout() {},
  })
  const render = () => env.driver.render(() => useStoryViewer('s', 'A', () => {}, () => {}))
  render()
  await flush()
  assert.equal(render().item.id, 's')
  revision++
  assert.equal(render().item, undefined)
  check.reject(new env.api.ApiError('Unavailable', 404))
  await flush()
  await flush()
  assert.equal(render().error, 'unavailable')
  assert.equal(render().canView, false)
  env.driver.close()
})

test('recommended page preserves visible items on middle-page errors, requires refresh for expired session and rechecks relations in place',async()=>{
  const env=runtime();let relation=0,loads=0,failure=500,checks=[]
  const posts=loadTs('src/features/posts/api/posts.api.ts',{'../../../lib/api-client':{apiRequest:async(path,init)=>{
    assert.equal(path,'/posts/lookup');assert.equal(init.method,'POST');assert.equal(init.signal.aborted,false)
    const {ids}=JSON.parse(init.body);checks.push(...ids);return ids.filter(id=>id!=='lost').map(id=>({id}))
  }}})
  const hook=loadTs('src/features/feed/hooks/useFeedPage.ts',{react:env.react,'../../../lib/api-client':env.api,'../../auth':{useSession:env.session.useSession},'../../friends':{useRelationshipRevision:()=>relation},'../../posts/api/posts.api':posts,'../api/feed.api':{getRecommendedFeed:async(_signal,cursor)=>{loads++;if(cursor)throw new env.api.ApiError('page failed',failure);return{items:[{id:'keep'},{id:'lost'}],nextCursor:'session:2',hasMore:true,mode:'ranked'}},getFriendsFeed:async()=>{throw Error('wrong feed called')}}},{AbortSignal,setInterval:()=>1,clearInterval:()=>{},document:{visibilityState:'visible'}}).useFeedPage
  const render=()=>env.driver.render(()=>hook('recommended'))
  render();await flush();let page=render();assert.equal(page.feedMode,'ranked')
  await page.loadMore();page=render();assert.equal(page.more,'error');assert.equal(page.items.length,2)
  failure=409;await page.loadMore();page=render();assert.equal(page.more,'expired');const before=loads;await page.loadMore();assert.equal(loads,before)
  relation++;render();await flush();await flush();page=render();assert.deepEqual(Array.from(page.items,item=>item.id),['keep']);assert.equal(loads,before);assert.deepEqual(checks,['keep','lost'])
  page.refresh();render();await flush();page=render();assert.equal(loads,before+1);assert.equal(page.items.length,2);env.driver.close()
})
test('the friends tab rechecks friendship as well as public visibility', async () => {
  const env = runtime(), bodies = []
  let revision = 0
  const posts = loadTs('src/features/posts/api/posts.api.ts', {
    '../../../lib/api-client': { apiRequest: async (_path, init) => { bodies.push(JSON.parse(init.body)); return [] } },
  })
  const { useFeedPage } = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: env.react, '../../../lib/api-client': env.api,
    '../../auth': { useSession: env.session.useSession }, '../../friends': { useRelationshipRevision: () => revision },
    '../../posts/api/posts.api': posts,
    '../api/feed.api': { getFriendsFeed: async () => ({ items: [{ id: 'public' }], nextCursor: 'next' }) },
  }, { AbortSignal, setInterval: () => 1, clearInterval() {} })
  const render = () => env.driver.render(() => useFeedPage('friends'))
  render()
  await flush()
  assert.equal(render().items.length, 1)
  revision++
  assert.equal(render().items.length, 0)
  await flush()
  await flush()
  assert.deepEqual(bodies, [{ ids: ['public'], friendsOnly: true }])
  assert.equal(render().items.length, 0)
  assert.equal(render().cursor, 'next')
  env.driver.close()
})

test('checking new recommendations reuses the current session, including an empty first page', async () => {
  const env = runtime(), probes = []
  let tick, loads = 0
  const { useFeedPage } = loadTs('src/features/feed/hooks/useFeedPage.ts', {
    react: env.react, '../../../lib/api-client': env.api,
    '../../auth': { useSession: env.session.useSession }, '../../friends': { useRelationshipRevision: () => 0 },
    '../../posts/api/posts.api': {},
    '../api/feed.api': {
      getRecommendedFeed: async () => { loads++; return { items: [], nextCursor: null, sessionId: 'session' } },
      checkRecommendations: async id => { probes.push(id); return { hasNewPosts: true } },
    },
  }, { AbortSignal, setInterval: fn => { tick = fn; return 1 }, clearInterval() {}, document: { visibilityState: 'visible' } })
  const render = () => env.driver.render(() => useFeedPage('recommended'))
  render()
  await flush()
  assert.equal(render().newPosts, false)
  tick()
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
  const Provider=loadTs('src/features/chat/ChatRealtime.tsx',{react:env.react,'react/jsx-runtime':{jsx,jsxs:jsx},'socket.io-client':{io:(value,config)=>{origin=value;options=config;return socket}},'../../lib/api-client':{API_BASE_URL:'http://localhost:4330',getAccessToken:env.api.getAccessToken},'../auth/session.store':env.session,'./chat-context':{ChatContext:{Provider:'ChatContext'}}},{window:{location:{origin:'http://localhost:4318'},setInterval:()=>1},document:{visibilityState:'visible',addEventListener:(name,fn)=>dom.set(name,fn),removeEventListener:name=>dom.delete(name)},clearInterval:()=>{}}).ChatRealtimeProvider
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
    './AppSidebar':{AppSidebar:'Sidebar'},'./AppRightRail':{AppRightRail:'Rail'},'../../features/friends':{RelationshipFeedback:'Feedback'},
    '../../features/auth':{useSession:env.session.useSession},'../../features/users':{UserSearchBar:'Search'},
    '../../features/notifications':{NotificationsBell:'Bell',NotificationsProvider:'Notifications'},'../../features/feed/feed.css':{},'../../styles/feature-controls.css':{}
  }).AppShell
  env.session.setSession({accessToken:'A',user:{id:'A',fullName:'Alice'}});assert.equal(Shell().key,'A')
  const mount=(old,phase)=>{
    const driver=hooks(),react={...driver.react,useSyncExternalStore:(_subscribe,snapshot)=>snapshot()},unread=deferred(),initial=deferred(),page=deferred(),signals=[],events=new Map(),dom=new Map();let disconnects=0,cleared=0,context
    const socket={active:false,connected:false,on(name,fn){events.set(name,fn)},off(name,fn){assert.equal(events.get(name),fn);events.delete(name)},connect(){},disconnect(){disconnects++}}
    const api={getUnreadCount:signal=>{signals.push(signal);return old?unread.promise:Promise.resolve({unreadCount:0})},getNotifications:(signal,{cursor})=>{signals.push(signal);return old?(cursor?page.promise:initial.promise):Promise.resolve({items:[],nextCursor:null})},markNotificationRead:async()=>{},markAllNotificationsRead:async()=>{}}
    const Provider=loadTs('src/features/notifications/components/NotificationsProvider.tsx',{react,'react/jsx-runtime':{jsx,jsxs:jsx},'../../friends':{useRelationshipRevision:()=>0},'../../../lib/api-client':env.api,'../../../lib/socket':{createNotificationsSocket:()=>socket},'../api/notifications.api':api,'../notifications-context':{NotificationsContext:{Provider:'Context'}}},{window:{setInterval:()=>1,clearInterval:()=>cleared++,addEventListener:(name,fn)=>dom.set(`w:${name}`,fn),removeEventListener:name=>dom.delete(`w:${name}`)},document:{visibilityState:'visible',addEventListener:(name,fn)=>dom.set(name,fn),removeEventListener:name=>dom.delete(name)}}).NotificationsProvider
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
