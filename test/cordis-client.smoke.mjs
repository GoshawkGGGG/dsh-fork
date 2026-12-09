/**
 * Real-Cordis activation smoke for the Client half: verifies the inject list
 * (including dotted Remote namespaces) is accepted and apply() runs cleanly.
 */
import assert from 'node:assert/strict'
import { Context, Service } from '@deepseek-ai/cordis'

const registrations = { slots: [], locales: [], listeners: [], mounts: [] }
globalThis.document = {
  createElement: () => ({ setAttribute() {}, remove() {}, textContent: '' }),
  head: { append() {} },
  addEventListener(type) { registrations.listeners.push(type) },
  removeEventListener() {},
  body: { dispatchEvent() {} },
}
globalThis.window = {
  __ModuleLoader__: { load(value) { globalThis.__registration = value } },
}

await import('../packages/dsh-fork/lib/client.js')
const module = globalThis.__registration.factory((specifier) => {
  if (specifier === 'react') {
    return {
      createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children }, children }),
      Fragment: 'Fragment',
      useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
      useEffect: () => {},
      useRef: (initial) => ({ current: initial }),
      useCallback: (callback) => callback,
      useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
    }
  }
  if (specifier === 'react-dom') return { createPortal: (node) => node }
  throw new Error(`unexpected module request: ${specifier}`)
})

function mockService(name, methods) {
  return class extends Service {
    constructor(ctx) { super(ctx, name); Object.assign(this, methods) }
  }
}

const root = new Context()
root.plugin(mockService('slots', {
  register(options, component) { registrations.slots.push({ options, component }); return () => {} },
  inject(_name, factory) { return factory() },
}))
root.plugin(mockService('contextMenus', { notify() {} }))
root.plugin(mockService('sessions', { list: { getSnapshot: () => ({ ids: [], byId: {} }) } }))
root.plugin(mockService('locale', {
  register(ns, dicts) { registrations.locales.push(ns); return () => {} },
  // The real locale service exposes bind(); without it the interceptor's
  // install fails and Cordis swallows the error, so the mock must include it.
  bind() { return (key) => key },
}))
root.plugin(mockService('remote', {
  async $mount(contribution) { registrations.mounts.push(contribution); return async () => {} },
  agentPresets: { list: async () => ({ ok: true, value: { presets: [] } }) },
  commands: { execute: async () => ({ ok: true, value: undefined }) },
  session: { rename: async () => ({ ok: true, value: { title: 'x', seq: 1 } }) },
}))
root.plugin(mockService('remote.agentPresets', { list: async () => ({ ok: true, value: { presets: [] } }) }))
root.plugin(mockService('remote.commands', { execute: async () => ({ ok: true, value: undefined }) }))
root.plugin(mockService('remote.session', { rename: async () => ({ ok: true, value: { title: 'x', seq: 1 } }) }))
root.plugin(mockService('workspaces', { list: { getSnapshot: () => ({ items: [], phase: 'ready' }), subscribe: () => () => {} } }))
root.plugin(mockService('uiWorkspace', { openSession() {} }))

root.plugin({ name: 'dsh-fork', inject: module.inject, apply: module.apply })
await new Promise((resolve) => setTimeout(resolve, 100))

assert.deepEqual(registrations.locales, ['dshFork'], 'apply did not run under real Cordis')
assert.equal(registrations.slots.length, 2)
assert.ok(registrations.listeners.includes('click'), 'the fork interceptor was not installed (apply swallowed an error)')
assert.equal(registrations.mounts.length, 1, 'the fork RPC contribution was not mounted (apply swallowed an error)')
assert.equal(registrations.mounts[0]?.descriptors?.[0]?.namespace, 'dshFork')
console.log('CLIENT SMOKE OK: plugin activated under real Cordis; 2 slot entries, 1 locale dictionary, the fork interceptor, and the fork RPC mount all installed')
await root.fiber.dispose()
