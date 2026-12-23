import assert from 'node:assert/strict'
import test from 'node:test'
import { hooks, loadTs } from './support/harness.mjs'

function jsxFactory() {
  return (type, props, key) => ({ type, props: props ?? {}, key })
}

function expand(node) {
  if (!node || typeof node !== 'object') return node
  if (Array.isArray(node)) return node.map(expand)
  if (typeof node.type === 'function') return expand(node.type(node.props))
  if (node.props && 'children' in node.props) {
    return { ...node, props: { ...node.props, children: expand(node.props.children) } }
  }
  return node
}

function collectNodes(node, predicate, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collectNodes(child, predicate, out)
    return out
  }
  if (predicate(node)) out.push(node)
  if (node.props && 'children' in node.props) collectNodes(node.props.children, predicate, out)
  return out
}

function makeRuntime() {
  const driver = hooks()
  const react = {
    ...driver.react,
    useLayoutEffect: driver.react.useEffect,
    useId: () => 'test-id',
    useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
  }
  const api = loadTs('src/lib/api-client.ts')
  const session = loadTs('src/features/auth/session.store.ts', { react, '../../lib/api-client': api })
  session.setSession({ accessToken: 'A', user: { id: 'A', fullName: 'Alice' } })
  const request = loadTs('src/hooks/useAccountRequest.ts', { react, '../features/auth/session.store': session })
  const draft = loadTs('src/hooks/usePrivateDraft.ts', { react, '../features/auth/session.store': session })
  return { driver, react, api, session, request, draft }
}

const samplePost = {
  id: 'post-1',
  author: { id: 'author-1', fullName: 'Linh Trang', avatarUrl: null },
  content: 'Hello world',
  media: [
    { id: 'm1', type: 'image', url: 'https://example.com/1.jpg' },
    { id: 'm2', type: 'video', url: '/media/assets/m2/content' },
  ],
  privacy: 'public',
  revision: 1,
  updatedAt: '2026-12-01T10:00:00Z',
  createdAt: '2026-12-01T10:00:00Z',
  permissions: { canEdit: false, canDelete: false },
  reactionCount: 2,
  currentUserReaction: null,
  commentCount: 1,
}

test('PostOptions renders hide recommendation inside .post-options-list, closes on click, and disables while pending', () => {
  const driver = hooks()
  const jsx = jsxFactory()
  const react = { ...driver.react, useLayoutEffect: driver.react.useEffect }
  let focused = 0
  const { PostOptions } = loadTs('src/features/posts/components/PostOptions.tsx', {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '../../feed/components/FeedIcon': { FeedIcon: ({ name }) => jsx('icon', { name }) },
    '../hooks/usePostManagement': { usePostManagement: () => ({ status: 'idle', open: async () => {}, close: () => {}, save: async () => {}, remove: async () => {} }) },
    './PostEditor': { PostEditor: () => null },
    './personal-post-composer.css': {},
  })

  let hiddenCalls = 0
  const render = (isHiding = false) => driver.render(() => expand(PostOptions({
    post: samplePost,
    onHideRecommendation: () => { hiddenCalls++ },
    isHidingRecommendation: isHiding,
  })))

  let tree = render()
  const trigger = collectNodes(tree, n => n.type === 'button' && n.props['aria-label'] === 'postOptions.title')[0]
  trigger.props.ref.current = { focus: () => { focused++ } }
  trigger.props.onClick()

  tree = render()
  const list = collectNodes(tree, n => n.type === 'div' && n.props.className === 'post-options-list')[0]
  assert.ok(list)
  const hideBtn = collectNodes(list, n => n.type === 'button')[0]
  assert.equal(hideBtn.props.disabled, false)
  hideBtn.props.onClick()
  assert.equal(hiddenCalls, 1)
  assert.equal(focused, 1)

  tree = render(true)
  assert.equal(collectNodes(tree, n => n.type === 'div' && n.props.className === 'post-options-list').length, 0)
  collectNodes(tree, n => n.type === 'button' && n.props['aria-label'] === 'postOptions.title')[0].props.onClick()
  tree = render(true)
  const disabledHide = collectNodes(tree, n => n.type === 'div' && n.props.className === 'post-options-list')[0]
  assert.equal(collectNodes(disabledHide, n => n.type === 'button')[0].props.disabled, true)
  driver.close()
})

test('FeedPostActions supports love default, 6 ordered reactions, hover delay timers with unmount cleanup, focus, and touch long-press', () => {
  const driver = hooks()
  const jsx = jsxFactory()
  const react = { ...driver.react, useId: () => 'picker-id' }
  const timers = new Map()
  let nextTimerId = 1
  const cleared = []
  const docListeners = new Map()

  const reactions = loadTs('src/features/posts/reactions.ts')
  const { FeedPostActions } = loadTs('src/features/feed/components/FeedPostActions.tsx', {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: (key, opts) => opts?.reaction ? `${key}:${opts.reaction}` : key }) },
    '../../posts/reactions': reactions,
    './FeedIcon': { FeedIcon: ({ name }) => jsx('icon', { name }) },
  }, {
    setTimeout: (fn, ms) => {
      const id = nextTimerId++
      timers.set(id, { fn, ms })
      return id
    },
    clearTimeout: id => {
      cleared.push(id)
      timers.delete(id)
    },
    document: {
      addEventListener: (name, fn) => docListeners.set(name, fn),
      removeEventListener: name => docListeners.delete(name),
    },
  })

  const calls = []
  const render = (reaction = null) => driver.render(() => expand(FeedPostActions({
    reaction,
    onReact: value => calls.push(value),
    commentsId: 'c1',
    isCommentsOpen: false,
    onToggleComments: () => {},
  })))

  let tree = render(null)
  const mainBtn = () => collectNodes(tree, n => n.type === 'button' && n.props['aria-controls'] === 'picker-id')[0]
  const tray = () => collectNodes(tree, n => n.type === 'div' && n.props.id === 'picker-id')[0]
  const picker = () => collectNodes(tree, n => n.type === 'div' && n.props.className === 'feed-reaction-picker')[0]

  // Default click sends 'love'; active reaction click toggles same reaction off
  assert.equal(mainBtn().props.children[0].type, 'icon')
  assert.equal(mainBtn().props.children[0].props.name, 'heart')
  mainBtn().props.onClick()
  assert.deepEqual(calls, ['love'])

  tree = render('haha')
  assert.equal(mainBtn().props['data-reaction'], 'haha')
  assert.equal(mainBtn().props.children[0].props.children, '😆')
  mainBtn().props.onClick()
  assert.deepEqual(calls, ['love', 'haha'])

  // 6 reaction options in exact order
  const optionButtons = collectNodes(tray(), n => n.type === 'button')
  assert.deepEqual(optionButtons.map(b => b.props['data-reaction']), ['love', 'like', 'haha', 'wow', 'sad', 'angry'])
  assert.equal(optionButtons[2].props['aria-pressed'], true)
  assert.equal(optionButtons[0].props['aria-pressed'], false)

  // Hover opens after ~200ms and closes after ~200ms
  assert.equal(tray().props.hidden, true)
  picker().props.onPointerEnter({ pointerType: 'mouse' })
  assert.equal(timers.size, 1)
  const [openTimer] = [...timers.values()]
  assert.equal(openTimer.ms, 200)
  openTimer.fn()
  timers.clear()
  tree = render('haha')
  assert.equal(tray().props.hidden, false)

  picker().props.onPointerLeave({ pointerType: 'mouse' })
  const [closeTimer] = [...timers.values()]
  assert.equal(closeTimer.ms, 200)
  closeTimer.fn()
  timers.clear()
  tree = render('haha')
  assert.equal(tray().props.hidden, true)

  // Focus opens tray; picking a reaction calls onReact(option) and closes
  picker().props.onFocus()
  tree = render('haha')
  assert.equal(tray().props.hidden, false)
  collectNodes(tray(), n => n.type === 'button')[4].props.onClick({ detail: 1 })
  tree = render('haha')
  assert.equal(calls.at(-1), 'sad')
  assert.equal(tray().props.hidden, true)

  // Touch long-press opens tray and suppresses the trailing tap click
  mainBtn().props.onPointerDown({ pointerType: 'touch', clientX: 10, clientY: 10 })
  const longPressTimer = [...timers.values()].at(-1)
  longPressTimer.fn()
  timers.clear()
  tree = render('haha')
  assert.equal(tray().props.hidden, false)
  mainBtn().props.onClick()
  assert.equal(calls.length, 3)

  // Pending hover timer is cleaned up on unmount
  picker().props.onPointerLeave({ pointerType: 'mouse' })
  assert.equal(timers.size, 1)
  driver.close()
  assert.equal(timers.size, 0)
  assert.ok(cleared.length > 0)
  assert.equal(docListeners.size, 0)
})

test('usePostReaction handles all 6 reactions and toggles off when clicking active reaction', async () => {
  const env = makeRuntime()
  const requests = []
  const state = loadTs('src/features/posts/post-state.ts', { react: env.react, '../auth/session.store': env.session })
  const { usePostReaction } = loadTs('src/features/posts/hooks/usePostReaction.ts', {
    react: env.react,
    '../../../hooks/useAccountRequest': env.request,
    '../../../lib/api-client': env.api,
    '../post-state': state,
    '../api/post-reactions.api': {
      setPostReaction: async (_postId, type) => {
        requests.push(type)
        return { postId: samplePost.id, reactionCount: type ? 3 : 2, currentUserReaction: type }
      },
    },
  })

  const render = () => env.driver.render(() => usePostReaction(samplePost))
  await render().react('wow')
  assert.equal(render().reaction, 'wow')
  assert.equal(render().reactionCount, 3)
  await render().react('wow')
  assert.equal(render().reaction, null)
  assert.equal(render().reactionCount, 2)
  assert.deepEqual(requests, ['wow', null])
  env.driver.close()
})

test('CommentThread renders MemberAvatar bubble, hides inline Edit/Delete, persists hide in usePrivateDraft, and clears on account switch', () => {
  const env = makeRuntime()
  const jsx = jsxFactory()
  const state = loadTs('src/features/posts/post-state.ts', { react: env.react, '../auth/session.store': env.session })
  const { CommentThread } = loadTs('src/features/posts/components/CommentThread.tsx', {
    react: env.react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: key => key, i18n: { language: 'en' } }) },
    'react-router-dom': { Link: ({ to, children, ...rest }) => jsx('a', { href: to, ...rest, children }) },
    '../../../components/common/MemberAvatar': { MemberAvatar: ({ user }) => jsx('avatar', { user }) },
    '../../../components/common/RateLimitNotice': { RateLimitNotice: () => null },
    '../../../hooks/useAccountRequest': env.request,
    '../../../hooks/usePagedResource': { usePagedResource: () => ({ items: [], isLoading: false, hasError: false }) },
    '../../../hooks/usePrivateDraft': env.draft,
    '../../../lib/api-client': env.api,
    '../../feed/components/FeedIcon': { FeedIcon: ({ name }) => jsx('icon', { name }) },
    '../api/post-comments.api': {},
    '../post-state': state,
  })

  const rootComment = {
    id: 'c1',
    author: { id: 'u2', fullName: 'Minh Hoàng', avatarUrl: null },
    content: 'Great post',
    createdAt: '2026-12-01T10:05:00Z',
    updatedAt: '2026-12-01T10:06:00Z',
    revision: 2,
    parentId: null,
    replyToId: null,
    replyTo: { id: 'u3', fullName: 'Bảo Ngọc', avatarUrl: null },
    deleted: false,
    replyCount: 0,
    permissions: { canEdit: true, canDelete: true },
  }

  const render = () => env.driver.render(() => expand(CommentThread({ post: samplePost, root: rootComment, onRefresh: () => {} })))
  let tree = render()

  // Avatar linked to author profile + bubble + inline mention link + meta row without inline edit/delete
  const avatarLink = collectNodes(tree, n => n.type === 'a' && n.props.className === 'comment-avatar-link')[0]
  assert.equal(avatarLink.props.href, '/profile/u2')
  assert.equal(collectNodes(avatarLink, n => n.type === 'avatar')[0].props.user.fullName, 'Minh Hoàng')
  const mentionLink = collectNodes(tree, n => n.type === 'a' && n.props.className === 'comment-mention')[0]
  assert.equal(mentionLink.props.href, '/profile/u3')
  assert.equal(mentionLink.props.children, 'Bảo Ngọc')
  const meta = collectNodes(tree, n => n.type === 'div' && n.props.className === 'comment-meta')[0]
  const metaButtons = collectNodes(meta, n => n.type === 'button')
  assert.deepEqual(metaButtons.map(b => b.props.children), ['threads.reply'])

  // 3-dot dropdown opens and exposes Hide, Edit, Delete (danger)
  const moreBtn = collectNodes(tree, n => n.type === 'button' && n.props.className === 'comment-more-button')[0]
  assert.equal(moreBtn.props['aria-haspopup'], 'menu')
  assert.equal(moreBtn.props['aria-expanded'], false)
  moreBtn.props.onClick()
  tree = render()
  const menu = collectNodes(tree, n => n.type === 'div' && n.props.className === 'comment-more-menu')[0]
  const menuItems = collectNodes(menu, n => n.type === 'button')
  assert.deepEqual(menuItems.map(b => b.props.children), ['threads.hide', 'threads.edit', 'threads.delete'])
  assert.equal(menuItems[2].props.className, 'post-danger')

  // Hiding replaces row with muted row + Undo, and clears on account switch
  menuItems[0].props.onClick()
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'div' && n.props.className?.includes('comment-row-hidden')).length, 1)
  const undoBtn = collectNodes(tree, n => n.type === 'button' && n.props.className === 'comment-unhide-btn')[0]
  assert.equal(undoBtn.props.children, 'threads.unhide')

  env.session.setSession({ accessToken: 'B', user: { id: 'B', fullName: 'Bob' } })
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'div' && n.props.className?.includes('comment-row-hidden')).length, 0)

  // Undo also unhides for the same user
  collectNodes(tree, n => n.type === 'button' && n.props.className === 'comment-more-button')[0].props.onClick()
  tree = render()
  collectNodes(tree, n => n.type === 'div' && n.props.className === 'comment-more-menu')[0].props.children[0].props.onClick()
  tree = render()
  collectNodes(tree, n => n.type === 'button' && n.props.className === 'comment-unhide-btn')[0].props.onClick()
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'div' && n.props.className?.includes('comment-row-hidden')).length, 0)

  // Author badge appears when comment author matches post author
  const ownAuthorComment = { ...rootComment, id: 'c-author', author: samplePost.author }
  const authorTree = env.driver.render(() => expand(CommentThread({ post: samplePost, root: ownAuthorComment, onRefresh: () => {} })))
  assert.equal(collectNodes(authorTree, n => n.type === 'span' && n.props.className === 'comment-author-badge')[0].props.children, 'threads.authorBadge')
  env.driver.close()
})

test('PersonalPostCard opens zoom modal with shared state, respects text selection / interactive targets / disableZoom', () => {
  const env = makeRuntime()
  const jsx = jsxFactory()
  const state = loadTs('src/features/posts/post-state.ts', { react: env.react, '../auth/session.store': env.session })
  let selection = ''
  const commentsResult = {
    post: samplePost,
    state: { status: 'ready', items: [], cursor: null },
    draft: '',
    changeDraft: () => {},
    sendStatus: 'idle',
    send: async () => {},
    retry: () => {},
    loadMore: async () => {},
    moreStatus: 'idle',
    commentCount: 5,
  }
  let lastCommentsOpen = null
  const reactionResult = { reaction: 'love', reactionCount: 7, status: 'idle', react: async () => {} }
  const parts = loadTs('src/features/posts/components/PostCardParts.tsx', {
    react: env.react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: key => key, i18n: { language: 'en' } }) },
    'react-router-dom': { Link: ({ to, children, ...rest }) => jsx('a', { href: to, ...rest, children }) },
    '../../../components/common/MemberAvatar': { MemberAvatar: () => jsx('avatar', {}) },
    '../../../components/common/RateLimitNotice': { RateLimitNotice: () => null },
    '../../auth': { useSession: env.session.useSession },
    '../../feed/components/FeedIcon': { FeedIcon: ({ name }) => jsx('icon', { name }) },
    '../../saved/SaveButton': { SaveButton: () => jsx('save', {}) },
    '../reactions': loadTs('src/features/posts/reactions.ts'),
    './PostOptions': { PostOptions: () => jsx('post-options', {}) },
  })
  const { PersonalPostCard } = loadTs('src/features/posts/components/PersonalPostCard.tsx', {
    react: env.react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
    'react-router-dom': { useNavigate: () => () => {} },
    '../../auth': { useSession: env.session.useSession },
    '../../feed/components/FeedPostActions': { FeedPostActions: () => jsx('actions', {}) },
    '../hooks/usePostComments': { usePostComments: (_post, isOpen) => { lastCommentsOpen = isOpen; return commentsResult } },
    '../hooks/usePostReaction': { usePostReaction: () => reactionResult },
    '../post-state': state,
    './PostCardParts': parts,
    './PostCommentsPanel': { PostCommentsPanel: () => jsx('comments-panel', {}) },
    './PostMedia': { PostMedia: props => jsx('post-media', props) },
    './PostZoomModal': { PostZoomModal: props => jsx('zoom-modal', props) },
    './post-interactions.css': {},
  }, {
    Element: class {},
    window: { origin: 'http://localhost', location: { origin: 'http://localhost' }, getSelection: () => ({ toString: () => selection }) },
    URL,
  })

  const render = (extra = {}) => env.driver.render(() => expand(PersonalPostCard({ post: samplePost, ...extra })))
  let tree = render()
  const copy = () => collectNodes(tree, n => n.type === 'p' && n.props.className === 'feed-post-copy')[0]
  const media = () => collectNodes(tree, n => n.type === 'post-media')[0]

  // Selected text does not open modal
  selection = 'Hello'
  copy().props.onClick({ target: {} })
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'zoom-modal').length, 0)

  // Clicking post text opens modal at index 0 with shared reaction & comments
  selection = ''
  copy().props.onClick({ target: {} })
  tree = render()
  assert.equal(lastCommentsOpen, true)
  const modal = collectNodes(tree, n => n.type === 'zoom-modal')[0]
  assert.equal(modal.props.initialIndex, 0)
  assert.equal(modal.props.comments, commentsResult)
  assert.equal(modal.props.reaction, 'love')
  assert.equal(modal.props.reactionCount, 7)

  // Close, then open via PostMedia.onOpenItem(1)
  modal.props.onClose()
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'zoom-modal').length, 0)
  media().props.onOpenItem(1)
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'zoom-modal')[0].props.initialIndex, 1)

  // disableZoom disables text click and omits onOpenItem
  tree = render({ disableZoom: true })
  assert.equal(media().props.onOpenItem, undefined)
  copy().props.onClick({ target: {} })
  tree = render({ disableZoom: true })
  assert.equal(collectNodes(tree, n => n.type === 'zoom-modal').length, 0)

  // PostOptions still renders for recommended hide even when canEdit/canDelete are false
  tree = render({ onHideRecommendation: () => {} })
  assert.equal(collectNodes(tree, n => n.type === 'post-options').length, 1)
  env.driver.close()
})

test('PostZoomModal opens native dialog, handles keyboard/swipe/backdrop/Escape, and defaults comments open', () => {
  const env = makeRuntime()
  let showCalls = 0, closeCalls = 0, closedProp = 0
  const jsx = (type, props, key) => {
    if (type === 'dialog' && props?.ref && !props.ref.current) {
      props.ref.current = { showModal: () => { showCalls++ }, close: () => { closeCalls++ } }
    }
    return { type, props: props ?? {}, key }
  }
  class FakeElement {
    constructor(tag = '') { this.tag = tag }
    closest(selector) { return selector.includes(this.tag) ? this : null }
  }
  const { PostZoomModal } = loadTs('src/features/posts/components/PostZoomModal.tsx', {
    react: env.react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    'react-i18next': { useTranslation: () => ({ t: (key, opts) => opts ? `${key}:${JSON.stringify(opts)}` : key }) },
    'react-router-dom': { useNavigate: () => () => {} },
    '../../../components/common/MemberAvatar': { MemberAvatar: () => jsx('avatar', {}) },
    '../../../components/common/RateLimitNotice': { RateLimitNotice: () => null },
    '../../auth': { useSession: env.session.useSession },
    '../../feed/components/FeedIcon': { FeedIcon: ({ name }) => jsx('icon', { name }) },
    '../../feed/components/FeedPostActions': { FeedPostActions: props => jsx('actions', props) },
    '../../media/ProtectedMedia': { ProtectedMedia: props => jsx('protected-media', props) },
    './PostCardParts': {
      PostHeader: props => jsx('post-header', props),
      PostStats: props => jsx('post-stats', props),
      PostReactionFeedback: () => null,
    },
    './PostCommentsPanel': { PostCommentsPanel: props => jsx('comments-panel', props) },
  }, {
    Element: FakeElement,
    URL,
    window: { origin: 'http://localhost', location: { origin: 'http://localhost' } },
  })

  const comments = {
    post: samplePost,
    state: { status: 'ready', items: [], cursor: null },
    draft: '', changeDraft: () => {}, sendStatus: 'idle', send: async () => {},
    retry: () => {}, loadMore: async () => {}, moreStatus: 'idle', commentCount: 1,
  }
  const render = (post = samplePost) => env.driver.render(() => expand(PostZoomModal({
    post,
    initialIndex: 0,
    reaction: 'love',
    reactionCount: 2,
    reactionStatus: 'idle',
    onReact: () => {},
    comments,
    onClose: () => { closedProp++ },
  })))

  let tree = render()
  const dialog = () => collectNodes(tree, n => n.type === 'dialog')[0]
  assert.equal(showCalls, 1)
  assert.equal(dialog().props['data-has-media'], true)
  assert.equal(collectNodes(tree, n => n.type === 'h2' && n.props.className === 'post-zoom-title').length, 1)
  assert.equal(collectNodes(tree, n => n.type === 'comments-panel')[0].props.hideComposer, true)
  assert.equal(collectNodes(tree, n => n.type === 'footer' && n.props.className === 'post-zoom-footer').length, 1)

  // ArrowRight switches to second item (ProtectedMedia for /media/ url)
  dialog().props.onKeyDown({ key: 'ArrowRight', target: new FakeElement('div'), preventDefault: () => {} })
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'protected-media').length, 1)

  // ArrowLeft inside textarea is ignored
  dialog().props.onKeyDown({ key: 'ArrowLeft', target: new FakeElement('textarea'), preventDefault: () => {} })
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'protected-media').length, 1)

  // Swipe right goes back to first item
  const stage = collectNodes(tree, n => n.type === 'div' && n.props.className === 'post-zoom-stage')[0]
  stage.props.onTouchStart({ touches: [{ clientX: 50, clientY: 100 }] })
  stage.props.onTouchEnd({ changedTouches: [{ clientX: 130, clientY: 105 }] })
  tree = render()
  assert.equal(collectNodes(tree, n => n.type === 'img').length, 1)

  // Backdrop click and onCancel trigger onClose
  const node = { nodeName: 'DIALOG' }
  dialog().props.onClick({ target: node, currentTarget: node })
  dialog().props.onCancel({ preventDefault: () => {} })
  assert.equal(closedProp, 2)

  // Text-only post renders without stage
  tree = render({ ...samplePost, media: [] })
  assert.equal(dialog().props['data-has-media'], false)
  assert.equal(collectNodes(tree, n => n.type === 'div' && n.props.className === 'post-zoom-stage').length, 0)
  assert.equal(collectNodes(tree, n => n.type === 'comments-panel').length, 1)

  env.driver.close()
  assert.equal(closeCalls, 1)
})
