// Offline contract test using the same module loader handshake as DSH.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

let definition = null
global.window = {
  __ModuleLoader__: { load(value) { definition = value } },
  location: { origin: 'http://127.0.0.1:24914' },
  addEventListener() {}, removeEventListener() {},
  setTimeout, clearTimeout, setInterval, clearInterval,
}
global.document = {
  body: { appendChild() {}, classList: { add() {}, remove() {} }, hasAttribute() { return false }, removeAttribute() {}, setAttribute() {} },
  head: { appendChild() {} },
  querySelector() { return null },
  visibilityState: 'visible',
  addEventListener() {}, removeEventListener() {},
}
global.localStorage = { getItem() { return null }, setItem() {} }
require(path.resolve(__dirname, '..', 'client.js'))
assert.ok(definition)
assert.equal(definition.id, '@local/dsh-wallpaper-engine')

function React() { /* empty */ }
React.createElement = () => null
React.Fragment = Symbol('Fragment')
React.useSyncExternalStore = (subscribe, get) => get()
React.useRef = () => ({ current: null })
React.useState = (initial) => [typeof initial === 'function' ? initial() : initial, () => {}]
React.useEffect = () => {}
React.useMemo = (fn) => fn()
const ReactDOM = { createPortal: () => null }
const value = definition.factory((name) => name === 'react' ? React : name === 'react-dom' ? ReactDOM : null)
assert.deepEqual(value.inject, ['slots', 'locale'])
const registrations = []
const locales = []
const ctx = {
  effect(fn) { return fn() },
  locale: {
    register(ns, locale, dict) { locales.push({ ns, locale, dict }); return () => {} },
    bind(ns) { return (key) => ns + ':' + key },
    subscribe() { return () => {} },
    getSnapshot() { return { active: 'zh', locales: [], revision: 0 } },
  },
  slots: {
    inject(name, callback) { return callback() },
    register(options, component) { registrations.push({ options, component }); return () => {} },
  },
}
value.apply(ctx)
assert.deepEqual(locales.map((item) => item.locale), ['en', 'zh'])
assert.ok(locales.every((item) => item.dict.nav && item.dict.title && item.dict.statusEngine))
assert.deepEqual(registrations.map((item) => item.options.name + ':' + (item.options.id || '')), [
  'shell.overlay:dsh-wallpaper-backdrop',
  'settings.section:wallpaper',
  'settings.section.icon:wallpaper',
])
assert.ok(registrations.every((item) => typeof item.component === 'function'))
const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')
assert.ok(source.includes('[data-composer-card]'), 'composer style is bundled')
assert.ok(source.includes('buildMonetTheme'), 'Monet palette builder is bundled')
console.log('client contract tests passed')
