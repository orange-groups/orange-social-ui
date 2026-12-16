import { useEffect, useRef, useState } from 'react'
import { createPostComment, deletePostComment, editPostComment, getPostComments } from '../api/post-comments.api'
import type { PostComment } from '../api/post-comments.api'
import type { PersonalPost } from '../api/posts.api'

export type CommentThread = {
  status: 'loading' | 'ready' | 'error'
  items: PostComment[]
  cursor: string | null
  more: 'idle' | 'loading' | 'error'
}
type Threads = Record<string, CommentThread>
type Editor = { action: 'edit' | 'delete' | 'reply'; target: PostComment; text: string }
const ROOT = 'root'
const EMPTY: CommentThread = { status: 'ready', items: [], cursor: null, more: 'idle' }

function changeItem(threads: Threads, target: PostComment, change: (item: PostComment) => PostComment | null) {
  const key = target.parentId ?? ROOT
  const thread = threads[key]
  const items = thread.items.flatMap(item => item.id === target.id ? change(item) ?? [] : item)
  return { ...threads, [key]: { ...thread, items } }
}

function adjustReplies(threads: Threads, parentId: string, delta: number) {
  const root = threads[ROOT].items.find(item => item.id === parentId)
  if (!root) return threads
  const replyCount = Math.max(0, root.replyCount + delta)
  return changeItem(threads, root, item => item.deleted && !replyCount ? null : { ...item, replyCount })
}

function newRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function usePostComments(post: PersonalPost, isOpen: boolean) {
  const [threads, setThreads] = useState<Threads>({ [ROOT]: { ...EMPTY, status: 'loading' } })
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState('')
  const [editor, setEditor] = useState<Editor>()
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'error'>('idle')
  const [count, setCount] = useState<number>()
  const controllerRef = useRef<AbortController | null>(null)
  const requests = useRef(new Set<string>())
  const pending = useRef(false)
  const requestId = useRef<string | null>(null)
  const replyId = useRef<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const controller = new AbortController()
    controllerRef.current = controller
    requests.current.clear()
    void getPostComments(post.id, controller.signal).then(
      page => {
        if (controller.signal.aborted) return
        setThreads({ [ROOT]: { ...EMPTY, items: page.items, cursor: page.nextCursor } })
        setCount(page.commentCount)
      },
      () => { if (!controller.signal.aborted) setThreads({ [ROOT]: { ...EMPTY, status: 'error' } }) },
    )
    return () => controller.abort()
  }, [post.id, isOpen, attempt])

  async function loadMore(parentId?: string) {
    const controller = controllerRef.current
    const key = parentId ?? ROOT
    const thread = threads[key]
    if (!controller || controller.signal.aborted || requests.current.has(key) || pending.current) return
    if (thread?.status === 'ready' && !thread.cursor) return
    requests.current.add(key)
    function setLoading(status: 'loading' | 'error') {
      setThreads(current => ({ ...current, [key]: thread?.cursor
        ? { ...current[key], more: status }
        : { ...EMPTY, status } }))
    }
    setLoading('loading')
    try {
      const page = await getPostComments(post.id, controller.signal, thread?.cursor ?? undefined, parentId)
      if (controller.signal.aborted) return
      setThreads(current => {
        const existing = current[key].items
        const seen = new Set(existing.map(item => item.id))
        const items = [...existing, ...page.items.filter(item => !seen.has(item.id))]
        return { ...current, [key]: { ...EMPTY, items, cursor: page.nextCursor } }
      })
    } catch {
      if (!controller.signal.aborted) setLoading('error')
    } finally {
      if (!controller.signal.aborted) requests.current.delete(key)
    }
  }

  function retry() {
    setThreads({ [ROOT]: { ...EMPTY, status: 'loading' } })
    setEditor(undefined)
    setSendStatus('idle')
    setAttempt(current => current + 1)
  }

  function start(action?: Editor['action'], target?: PostComment) {
    if (pending.current) return
    if (action === 'reply' && target && !threads[target.id] && target.replyCount) void loadMore(target.id)
    setEditor(action && target ? { action, target, text: action === 'edit' ? target.content : '' } : undefined)
    replyId.current = null
    setSendStatus('idle')
  }

  function changeDraft(value: string) {
    if (editor) {
      replyId.current = null
      setEditor({ ...editor, text: value })
    } else {
      requestId.current = null
      setDraft(value)
    }
    setSendStatus('idle')
  }

  async function send() {
    const text = (editor?.text ?? draft).trim()
    if (pending.current || threads[ROOT].status !== 'ready' || (!text && editor?.action !== 'delete')) return
    const parentId = editor?.action === 'reply' ? editor.target.id : undefined
    if (parentId && threads[parentId] && threads[parentId].status !== 'ready') return
    pending.current = true
    setSendStatus('sending')
    try {
      if (editor?.action === 'edit') {
        const updated = await editPostComment(post.id, editor.target.id, text)
        setThreads(current => changeItem(current, editor.target, item => ({ ...item, ...updated })))
      } else if (editor?.action === 'delete') {
        const { target } = editor
        const result = await deletePostComment(post.id, target.id)
        setCount(result.commentCount)
        setThreads(current => {
          const next = changeItem(current, target, item => result.replyCount
            ? { ...item, content: '', deleted: true, replyCount: result.replyCount } : null)
          return target.parentId ? adjustReplies(next, target.parentId, -1) : next
        })
      } else {
        const id = parentId ? replyId : requestId
        const { comment, commentCount } = await createPostComment(post.id, id.current ??= newRequestId(), text, parentId)
        id.current = null
        setCount(commentCount)
        setThreads(current => {
          const key = parentId ?? ROOT
          const thread = current[key] ?? EMPTY
          const items = [comment, ...thread.items.filter(item => item.id !== comment.id)]
          const next = { ...current, [key]: { ...thread, items } }
          return parentId && items.length > thread.items.length ? adjustReplies(next, parentId, 1) : next
        })
        if (!parentId) setDraft('')
      }
      setEditor(undefined)
      setSendStatus('idle')
    } catch {
      setSendStatus('error')
    } finally {
      pending.current = false
    }
  }

  return {
    state: threads[ROOT], threads, editor, start, draft, changeDraft, sendStatus, send, retry, loadMore,
    commentCount: count ?? post.commentCount,
  }
}
