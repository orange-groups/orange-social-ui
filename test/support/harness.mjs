import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'
const require = createRequire(import.meta.url)
const ts = require('typescript')

export function loadTs(path, mocks = {}, globals = {}) {
  const source = readFileSync(resolve(path), 'utf8').replace(/import\.meta\.env\.VITE_(?:ORANGE_)?API_BASE_URL/g, 'undefined')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX } }).outputText
  const exports = {}
  const context = vm.createContext({ exports, require: name => {
    if (name in mocks) return mocks[name]
    throw new Error(`Unmocked test import: ${name}`)
  }, URL, Headers, Response, Blob, FormData, AbortController, console, ...globals })
  vm.runInContext(js, context, { filename: path })
  return exports
}

// Deterministic hook state/effect driver; no DOM/React renderer claims.
export function hooks() {
  const slots = []
  let cursor = 0
  let queued = []
  const react = {
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next }]
    },
    useRef(initial) {
      const index = cursor++
      return slots[index] ??= { current: initial }
    },
    useCallback(callback, deps) {
      const index = cursor++
      const old = slots[index]
      if (!old || deps.some((value, i) => value !== old.deps[i])) slots[index] = { deps, callback }
      return slots[index].callback
    },
    useEffect(effect, deps) {
      const index = cursor++
      const old = slots[index]
      if (!old || !deps || deps.some((value, i) => value !== old.deps[i])) queued.push(() => {
        old?.cleanup?.()
        slots[index] = { deps, cleanup: effect() }
      })
    },
  }
  return { react, render(fn) { cursor = 0; const result = fn(); const effects = queued; queued = []; effects.forEach(effect => effect()); return result },
    close() { slots.forEach(slot => slot?.cleanup?.()) } }
}
export const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
export const flush = async () => { await Promise.resolve(); await Promise.resolve() }
