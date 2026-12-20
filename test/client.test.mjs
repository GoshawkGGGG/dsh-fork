/**
 * Browser-half checks: the header preset control, the sidebar fork menu
 * entry, and the fork dialog. The bundle is loaded through
 * `window.__ModuleLoader__` and the registered components are called with a
 * minimal React stand-in (React ships inside the browser bundle).
 *
 *   node --test test/client.test.mjs
 */

import assert from 'node:assert/strict'
import test from 'node:test'

/** The smallest React surface the bundle uses. State slots persist across
 * renders within one load, so a setter's update is visible to the next
 * renderControl call — the way real React carries state between renders. */
function reactStandIn(states) {
  let stateIndex = 0
  const store = []
  return {
    createElement(type, props, ...children) {
      return { type, props: { ...(props ?? {}), children }, children }
    },
    Fragment: 'Fragment',
    useState(initial) {
      const index = stateIndex
      stateIndex += 1
      if (store[index] === undefined) {
        const value = states !== undefined && index < states.length
          ? states[index]
          : (typeof initial === 'function' ? initial() : initial)
        store[index] = { value }
      }
      return [store[index].value, (next) => {
        store[index].value = typeof next === 'function' ? next(store[index].value) : next
      }]
    },
    useEffect() {},
    useRef(initial) { return { current: initial } },
    useCallback(callback) { return callback },
    useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() },
    /** A render pass re-walks every component from its first hook. */
    __resetStateIndex() { stateIndex = 0 },
  }
}

/** Load the browser bundle and return its plugin module. */
let loads = 0
let currentReact = null
async function loadPlugin(states) {
  let registration
  globalThis.window = {
    __ModuleLoader__: { load(value) { registration = value } },
  }
  loads += 1
  await import(`../packages/dsh-fork/lib/client.js?load=${loads}`)
  assert.ok(registration !== undefined, 'the bundle did not register itself')
  assert.equal(registration.id, 'dsh-fork')
  const React = reactStandIn(states)
  currentReact = React
  return registration.factory((specifier) => {
    if (specifier === 'react') return React
    if (specifier === 'react-dom') return { createPortal: (node) => node }
    throw new Error(`unexpected module request: ${specifier}`)
  })
}

/** A browser context that records what the plugin registers. `official` maps
 * an official namespace to its active-language labels, so `ctx.locale.bind`
 * behaves like the real locale service reading the official dictionaries. */
function harness(sessions = { ids: [], byId: {} }, official = {}) {
  const slots = []
  const locales = []
  const styles = []
  const listeners = new Map()
  const uninstalled = []
  const bodyDispatched = []
  const element = (attributes = {}, text = '', parent = null, tagName = 'div', children = []) => ({
    attributes,
    textContent: text,
    tagName,
    parent,
    children,
    closest(selector) {
      let node = this
      while (node !== null) {
        if (selector === 'button[aria-label]' && node.attributes['aria-label'] !== undefined) return node
        if (selector === '[role="menu"]' && node.attributes.role === 'menu') return node
        if (selector === 'button' && node.tagName === 'button') return node
        if (selector === '[data-turn-tail]' && node.attributes['data-turn-tail'] !== undefined) return node
        node = node.parent
      }
      return null
    },
    getAttribute(name) { return this.attributes[name] ?? null },
    hasAttribute(name) { return this.attributes[name] !== undefined },
    querySelector(selector) {
      const matches = (node) => {
        if (selector === '[data-dsh-fork-session]') return node.attributes['data-dsh-fork-session'] !== undefined
        if (selector === '[class*="itemLabel"]') return String(node.attributes.class ?? '').includes('itemLabel')
        return false
      }
      const walk = (node) => {
        for (const child of node.children ?? []) {
          if (matches(child)) return child
          const found = walk(child)
          if (found !== null) return found
        }
        return null
      }
      return walk(this)
    },
  })
  globalThis.document = {
    createElement: () => ({ setAttribute() {}, remove() {}, textContent: '' }),
    head: { append(...nodes) { styles.push(...nodes) } },
    body: { dispatchEvent(event) { bodyDispatched.push(event) } },
    addEventListener(type, handler) {
      const list = listeners.get(type) ?? []
      list.push(handler)
      listeners.set(type, list)
    },
    removeEventListener(type, handler) {
      const list = listeners.get(type) ?? []
      const index = list.indexOf(handler)
      if (index !== -1) list.splice(index, 1)
    },
  }
  globalThis.PointerEvent = class { constructor(type, init) { this.type = type; this.bubbles = init?.bubbles === true } }
  const ctx = {
    effect(fn, label) {
      const dispose = fn()
      return () => { uninstalled.push(label); if (typeof dispose === 'function') dispose() }
    },
    locale: {
      register(namespace, dictionaries) { locales.push({ namespace, dictionaries }) },
      bind(ns) { return (key) => official[ns]?.[key] ?? key },
    },
    contextMenus: { notify() {} },
    sessions: { list: { getSnapshot: () => sessions } },
    remote: {
      async $mount(contribution) { ctx.mounts.push(contribution); return async () => {} },
      agentPresets: { list: async () => ({ ok: true, value: { presets: [] } }) },
      commands: { execute: async (sessionId, line) => { ctx.commandCalls.push({ sessionId, line }); return ctx.commandResult } },
      session: { rename: async () => ({ ok: true, value: { title: 'x', seq: 1 } }) },
    },
    // Call-time namespace reads, the way the dialog reaches its own RPC.
    get(name) {
      if (name === 'remote.dshFork') return { fork: async (payload) => { ctx.forkCalls.push(payload); return ctx.forkResult } }
      return undefined
    },
    uiWorkspace: { openSession(id) { ctx.opened.push(id) } },
    forkCalls: [],
    forkResult: { ok: true, value: { ok: true, sessionId: 'session-child' } },
    mounts: [],
    commandCalls: [],
    commandResult: { ok: true, value: { result: { kind: 'success', text: 'session-child' } } },
    opened: [],
    slots: {
      register(options, component) { slots.push({ options, component }); return () => {} },
      inject(_name, factory) { return factory() },
    },
  }
  const dispatch = (type, target) => {
    const event = {
      target,
      defaultPrevented: false,
      stopped: false,
      preventDefault() { this.defaultPrevented = true },
      stopPropagation() { this.stopped = true },
      stopImmediatePropagation() { this.stopped = true },
    }
    for (const handler of listeners.get(type) ?? []) handler(event)
    return event
  }
  return { ctx, slots, locales, listeners, uninstalled, bodyDispatched, element, dispatch, forkCalls: ctx.forkCalls, forkResult: ctx.forkResult, mounts: ctx.mounts, commandCalls: ctx.commandCalls, commandResult: ctx.commandResult, opened: ctx.opened }
}

/** The locale function the slot hands to a component. */
function translator(dictionary) {
  return (key, params) => {
    const text = dictionary[key]
    if (typeof text !== 'string') return key
    if (params === undefined) return text
    return text.replace(/\{(\w+)\}/gu, (match, name) => String(params[name] ?? match))
  }
}

/**
 * Render a slot entry exactly once, expanding every function component into
 * its host-element tree. Rendering once (rather than re-rendering per query)
 * keeps the stand-in's useState sequence consistent across repeated finds.
 */
function renderDeep(node) {
  if (node === null || node === undefined) return node
  // Text leaves pass through untouched; wrapping them would corrupt equality.
  if (typeof node !== 'object') return node
  if (Array.isArray(node)) return node.map(renderDeep)
  if (typeof node.type === 'function') return renderDeep(node.type(node.props))
  const children = node.props?.children ?? node.children ?? []
  const rendered = renderDeep(children)
  return { ...node, props: { ...node.props, children: rendered }, children: rendered }
}

/** Call a slot entry and fully render it once. */
function renderControl(entry, props) {
  currentReact?.__resetStateIndex?.()
  return renderDeep(entry.component(props))
}

/** Depth-first search, expanding function components as it descends. */
function findNode(candidate, predicate) {
  if (candidate === undefined || candidate === null) return undefined
  if (Array.isArray(candidate)) {
    for (const child of candidate) {
      const found = findNode(child, predicate)
      if (found !== undefined) return found
    }
    return undefined
  }
  // A function component is rendered in place so nested controls are seen.
  if (typeof candidate.type === 'function') {
    return findNode(candidate.type(candidate.props), predicate)
  }
  if (predicate(candidate)) return candidate
  return findNode(candidate.props?.children, predicate)
}

/** Call a control and find the trigger button it renders. */
function buttonOf(entry, props) {
  const node = renderControl(entry, props)
  const button = findNode(node, (candidate) => candidate.type === 'button')
  assert.ok(button !== undefined, 'the control rendered no button')
  return button
}

function sessionsOf(row) {
  return (selector) => selector({ byId: { 'session-1': row } })
}

test('the bundle registers the preset control and the dialog, plus the DOM interceptor', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  assert.deepEqual(h.locales.map((entry) => entry.namespace), ['dshFork'])
  assert.deepEqual(
    h.slots.map((entry) => [entry.options.name, entry.options.id, entry.options.order]),
    [
      ['conversation.session.header.actions', 'dsh-fork-agent-preset', -9],
      ['shell.overlay', 'dsh-fork-dialog', undefined],
    ],
  )
  for (const entry of h.slots) assert.equal(entry.options.locale, 'dshFork')
  // The interceptor installed one click capture listener.
  assert.equal((h.listeners.get('click') ?? []).length, 1)
})

test('the preset control renders a named menu button for a session with a preset', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const entry = h.slots.find((slot) => slot.options.id === 'dsh-fork-agent-preset')
  const button = buttonOf(entry, {
    sessionId: 'session-1',
    useSessions: sessionsOf({ projectionValues: { agentPreset: 'standard' } }),
    t: translator(h.locales[0].dictionaries.en),
  })
  assert.equal(button.props.type, 'button')
  assert.equal(button.props['aria-haspopup'], 'menu')
  assert.equal(button.props['aria-expanded'], false)
  assert.equal(button.props['aria-label'], 'Agent preset: standard')
})

test('a preset-less session renders no control but keeps its view marker', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const entry = h.slots.find((slot) => slot.options.id === 'dsh-fork-agent-preset')
  const node = renderControl(entry, {
    sessionId: 'session-1',
    useSessions: sessionsOf({ projectionValues: {} }),
    t: translator(h.locales[0].dictionaries.en),
  })
  // The dropdown is withheld, but the per-view marker still renders so the
  // message-bottom branch button can resolve its session.
  assert.equal(findNode(node, (candidate) => candidate.type === 'button'), undefined)
  const marker = findNode(node, (candidate) => candidate.type === 'span' && candidate.props?.['data-dsh-fork-session'] !== undefined)
  assert.ok(marker !== undefined, 'the per-view marker is missing for a preset-less session')
})

test('the trigger stays mounted while its menu is open', async () => {
  // PresetControl states: presets, rosterError, then the Dropdown's
  // open / anchor / active / busy / error.
  const plugin = await loadPlugin([[], null, true, { top: 100, left: 50 }, 0, false, null])
  const h = harness()
  await plugin.apply(h.ctx)
  const entry = h.slots.find((slot) => slot.options.id === 'dsh-fork-agent-preset')
  const node = renderControl(entry, {
    sessionId: 'session-1',
    useSessions: sessionsOf({ projectionValues: { agentPreset: 'standard' } }),
    t: translator(h.locales[0].dictionaries.en),
  })
  const trigger = findNode(node, (candidate) => candidate.type === 'button' && candidate.props?.['aria-haspopup'] === 'menu')
  assert.ok(trigger !== undefined, 'the trigger button is unmounted while the menu is open')
  assert.equal(trigger.props['aria-expanded'], true)
  const menu = findNode(node, (candidate) => candidate.props?.className === 'dshFork-menu')
  assert.ok(menu !== undefined, 'the open menu is not rendered')
})

test('a preset switch that drops history tools raises the localized notice', async () => {
  const plugin = await loadPlugin([[{ id: 'cordis' }, { id: 'standard' }], null, true, { top: 100, left: 50 }, 0, false, null])
  const h = harness()
  await plugin.apply(h.ctx)
  const notices = []
  h.ctx.contextMenus.notify = (text) => { notices.push(text) }
  h.ctx.commandResult = {
    ok: true,
    value: { result: { kind: 'success', text: 'Switched the agent preset to cordis. This preset no longer provides: web_fetch, web_search.' } },
  }
  const t = translator(h.locales[0].dictionaries.en)
  const entry = h.slots.find((slot) => slot.options.id === 'dsh-fork-agent-preset')
  const render = () => renderControl(entry, {
    sessionId: 'session-1',
    useSessions: sessionsOf({ projectionValues: { agentPreset: 'standard' } }),
    t,
  })
  // The state sequence opens the menu directly; clicking the trigger would close it.
  const item = findNode(render(), (candidate) => candidate.type === 'button' && candidate.props?.role === 'menuitemradio' && candidate.props?.['aria-checked'] === 'false')
  assert.ok(item !== undefined, 'the non-selected preset item did not render')
  await item.props.onClick()
  assert.deepEqual(notices, [
    'Switched. This preset no longer provides: web_fetch, web_search. Calls already made stay in history, but the model cannot invoke them again.',
  ])
})

test('the preset slot renders a per-view session marker', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const entry = h.slots.find((slot) => slot.options.id === 'dsh-fork-agent-preset')
  const node = renderControl(entry, {
    sessionId: 'session-1',
    useSessions: sessionsOf({ projectionValues: { agentPreset: 'standard' } }),
    t: translator(h.locales[0].dictionaries.en),
  })
  const marker = findNode(node, (candidate) => candidate.type === 'span' && candidate.props?.['data-dsh-fork-session'] === 'session-1')
  assert.ok(marker !== undefined, 'no per-view session marker rendered')
  assert.equal(marker.props.hidden, true)
})

test('clicking the official message-bottom branch button opens the fork dialog', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  assert.equal(renderControl(dialogEntry, { t }), null)

  // The view's rendered marker identifies the button's own session.
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  const branchButton = h.element({ 'aria-label': '在新对话中分支' }, '', view, 'button')
  const event = h.dispatch('click', branchButton)
  assert.equal(event.defaultPrevented, true, 'the official fork was not stopped')
  assert.equal(event.stopped, true, 'the official fork handler was not blocked')
  const dialog = renderControl(dialogEntry, { t })
  assert.ok(findNode(dialog, (candidate) => candidate.props?.role === 'dialog') !== undefined, 'the fork dialog did not open')
})

test('the english branch label is intercepted the same way', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  const branchButton = h.element({ 'aria-label': 'Branch into a new conversation' }, '', view, 'button')
  const event = h.dispatch('click', branchButton)
  assert.equal(event.defaultPrevented, true)
  assert.ok(findNode(renderControl(dialogEntry, { t }), (candidate) => candidate.props?.role === 'dialog') !== undefined)
})

test('the interceptor follows the official current language (japanese)', async () => {
  const plugin = await loadPlugin()
  // The official chat dictionary is in Japanese for this session.
  const h = harness({ ids: [], byId: {} }, { chat: { 'message.branch': '新しい会話に分岐' } })
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  const branchButton = h.element({ 'aria-label': '新しい会話に分岐' }, '', view, 'button')
  const event = h.dispatch('click', branchButton)
  assert.equal(event.defaultPrevented, true, 'a Japanese branch button was not intercepted')
  assert.ok(findNode(renderControl(dialogEntry, { t }), (candidate) => candidate.props?.role === 'dialog') !== undefined)
})

test('the sidebar interceptor follows the official current language (french)', async () => {
  const plugin = await loadPlugin()
  // The official workspace dictionary is in French for this session.
  const h = harness({ ids: [], byId: {} }, { workspace: { 'menu.fork': 'Créer une branche de la session' } })
  h.ctx.contextMenus.active = {
    getSnapshot: () => ({ kind: 'session', value: { sessionId: 'session-9', displayTitle: 'dev' } }),
  }
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const menu = h.element({ role: 'menu' })
  const labelSpan = h.element({ class: 'x_itemLabel_y' }, 'Créer une branche de la session')
  const forkItem = h.element({ type: 'button' }, '', menu, 'button', [labelSpan])
  const event = h.dispatch('click', forkItem)
  assert.equal(event.defaultPrevented, true, 'a French fork menu item was not intercepted')
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.ok(findNode(renderControl(dialogEntry, { t }), (candidate) => candidate.props?.role === 'dialog') !== undefined)
})

test('an unavailable branch button keeps its native behavior', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const event = h.dispatch('click', h.element({ 'aria-label': '在新对话中分支', 'data-unavailable': '', 'aria-disabled': 'true' }))
  assert.equal(event.defaultPrevented, false, 'the unavailable button was intercepted')
  assert.equal(renderControl(dialogEntry, { t }), null)
})

test('an unrelated click is left alone', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const event = h.dispatch('click', h.element({ 'aria-label': 'Copy message' }))
  assert.equal(event.defaultPrevented, false)
  assert.equal(renderControl(dialogEntry, { t }), null)
})

test('the sidebar fork menu item opens the dialog for its own row', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  // The menu's captured target identifies the row session (no title lookup).
  h.ctx.contextMenus.active = {
    getSnapshot: () => ({ kind: 'session', value: { sessionId: 'session-9', displayTitle: '开发' } }),
  }
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')

  // The label sits in its own span; a displayed shortcut cannot spoil the match.
  const menu = h.element({ role: 'menu' })
  const labelSpan = h.element({ class: 'x_itemLabel_y' }, '分叉会话')
  const shortcutSpan = h.element({ class: 'x_shortcut_y' }, 'Ctrl+B')
  const forkItem = h.element({ type: 'button' }, '', menu, 'button', [labelSpan, shortcutSpan])
  const event = h.dispatch('click', forkItem)
  assert.equal(event.defaultPrevented, true)
  // The synthesized outside press lands on a setTimeout tick.
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(h.bodyDispatched.length, 1, 'no outside press was synthesized to close the menu')
  const dialog = renderControl(dialogEntry, { t })
  const dialogNode = findNode(dialog, (candidate) => candidate.props?.role === 'dialog')
  assert.ok(dialogNode !== undefined, 'the fork dialog did not open for the row session')
})

test('a menu whose target is not a session leaves the official fork untouched', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  h.ctx.contextMenus.active = { getSnapshot: () => null }
  await plugin.apply(h.ctx)
  const menu = h.element({ role: 'menu' })
  const labelSpan = h.element({ class: 'x_itemLabel_y' }, 'Fork session')
  const forkItem = h.element({ type: 'button' }, '', menu, 'button', [labelSpan])
  const event = h.dispatch('click', forkItem)
  assert.equal(event.defaultPrevented, false, 'a non-session menu was intercepted anyway')
})

test('uninstalling the interceptor restores the official behavior', async () => {
  const plugin = await loadPlugin()
  const h = harness()
  const disposer = h.ctx.effect
  const disposers = []
  h.ctx.effect = (fn, label) => { const d = fn(); disposers.push(d); return d }
  await plugin.apply(h.ctx)
  for (const dispose of disposers) if (typeof dispose === 'function') dispose()
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const event = h.dispatch('click', h.element({ 'aria-label': '在新对话中分支' }))
  assert.equal(event.defaultPrevented, false, 'the listener survived disposal')
  assert.equal(renderControl(dialogEntry, { t }), null)
  assert.equal((h.listeners.get('click') ?? []).length, 0, 'the click listener was not removed')
})

test('confirming the dialog calls the fork RPC with the followed workspace', async () => {
  // ForkDialog states: workspaces, presets, workspaceId, presetId, busy, error.
  const plugin = await loadPlugin([
    [{ workspaceId: 'ws-1', title: 'Target', sessionIds: ['session-1'] }],
    [],
    '',
    '',
    false,
    null,
  ])
  const h = harness({ ids: ['session-1'], byId: { 'session-1': { title: 'dev' } } })
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')

  // The interceptor opens the dialog for the viewed session.
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  h.dispatch('click', h.element({ 'aria-label': '在新对话中分支' }, '', view, 'button'))

  const dialog = renderControl(dialogEntry, { ctx: h.ctx, t })
  const workspaceOption = findNode(dialog, (candidate) => candidate.type === 'option' && candidate.props?.value === '')
  const followText = Array.isArray(workspaceOption.props.children) ? workspaceOption.props.children[0] : workspaceOption.props.children
  assert.equal(followText, 'Follow source session (Target)', 'the follow option does not name the source workspace')
  const confirm = findNode(dialog, (candidate) => candidate.type === 'button' && candidate.props?.className === 'dshFork-action dshFork-actionPrimary')
  assert.ok(confirm !== undefined, 'the confirm button is missing')
  confirm.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(h.forkCalls.length, 1, 'the fork RPC was not called')
  assert.deepEqual(h.forkCalls[0], { sessionId: 'session-1', workspaceId: 'ws-1' }, 'the RPC payload ignored the followed workspace')
  assert.deepEqual(h.opened, ['session-child'], 'the branch session did not open')
})

test('an explicit workspace and preset travel in the RPC payload', async () => {
  const plugin = await loadPlugin([
    [{ workspaceId: 'ws-1', title: 'Target', sessionIds: [] }],
    [{ id: 'ptc', name: 'PTC' }],
    'ws-1',
    'ptc',
    false,
    null,
  ])
  const h = harness({ ids: ['session-1'], byId: { 'session-1': { title: 'dev' } } })
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  h.dispatch('click', h.element({ 'aria-label': 'Branch into a new conversation' }, '', view, 'button'))
  const dialog = renderControl(dialogEntry, { ctx: h.ctx, t })
  const confirm = findNode(dialog, (candidate) => candidate.type === 'button' && candidate.props?.className === 'dshFork-action dshFork-actionPrimary')
  confirm.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(h.forkCalls[0], { sessionId: 'session-1', workspaceId: 'ws-1', presetId: 'ptc' })
})

test('the branch button names its turn in the RPC payload', async () => {
  // The official button sits inside a data-turn-tail container; the Host cuts
  // exactly at that turn's completed end, like the official fork does.
  const plugin = await loadPlugin([
    [{ workspaceId: 'ws-1', title: 'Target', sessionIds: ['session-1'] }],
    [],
    '',
    '',
    false,
    null,
  ])
  const h = harness({ ids: [], byId: {} })
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const tail = h.element({ 'data-turn-tail': '3' }, '', null, 'div', [marker])
  const view = h.element({}, '', null, 'div', [tail])
  h.dispatch('click', h.element({ 'aria-label': 'Branch into a new conversation' }, '', tail, 'button'))
  const dialog = renderControl(dialogEntry, { ctx: h.ctx, t })
  const confirm = findNode(dialog, (candidate) => candidate.type === 'button' && candidate.props?.className === 'dshFork-action dshFork-actionPrimary')
  confirm.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(h.forkCalls[0], { sessionId: 'session-1', workspaceId: 'ws-1', turn: 3 })
})

test('a failed fork RPC surfaces the localized refusal as a toast', async () => {
  const plugin = await loadPlugin([
    [{ workspaceId: 'ws-1', title: 'Target', sessionIds: ['session-1'] }],
    [],
    '',
    '',
    false,
    null,
  ])
  const h = harness({ ids: [], byId: {} })
  h.ctx.forkResult = { ok: true, value: { ok: false, code: 'fork.unknown-workspace', detail: 'ws-1' } }
  const toasts = []
  h.ctx.contextMenus.notify = (text) => { toasts.push(text) }
  await plugin.apply(h.ctx)
  const t = translator(h.locales[0].dictionaries.en)
  const dialogEntry = h.slots.find((slot) => slot.options.id === 'dsh-fork-dialog')
  const marker = h.element({ 'data-dsh-fork-session': 'session-1' })
  const view = h.element({}, '', null, 'div', [marker])
  h.dispatch('click', h.element({ 'aria-label': '在新对话中分支' }, '', view, 'button'))
  const dialog = renderControl(dialogEntry, { ctx: h.ctx, t })
  const confirm = findNode(dialog, (candidate) => candidate.type === 'button' && candidate.props?.className === 'dshFork-action dshFork-actionPrimary')
  confirm.props.onClick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  // The dialog closes at once and the refusal arrives as a background toast.
  assert.equal(renderControl(dialogEntry, { ctx: h.ctx, t }), null, 'the dialog stayed open after confirm')
  assert.equal(toasts.length, 1, 'the refusal did not surface as a toast')
  assert.match(toasts[0], /does not exist/)
})
