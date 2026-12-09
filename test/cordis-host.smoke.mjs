/**
 * Real-Cordis integration smoke: activate the Host half against mocked
 * services and drive both commands once. This exercises the inject
 * declaration, ctx.effect usage and service access under the real runtime.
 */
import assert from 'node:assert/strict'
import { Context, Service } from '@deepseek-ai/cordis'
import { apply, inject } from '../packages/dsh-fork/lib/types/index.js'

function mockService(name, methods) {
  return class extends Service {
    constructor(ctx) { super(ctx, name); Object.assign(this, methods) }
  }
}

const registered = new Map()
const created = []
const appended = []
const attached = []
const recomposed = []

const root = new Context()
root.plugin(mockService('commands', {
  register(def) { registered.set(def.name, def); return () => registered.delete(def.name) },
}))
root.plugin(mockService('sessionQuery', {
  async observeSession() {
    return {
      events: [
        { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
        { type: 'turn/end', seq: 1, time: 2, data: { turn: 1, reason: { kind: 'completed' } } },
      ],
      header: { id: 'session-source', cwd: '/source/dir' },
      projections: { values: { agentPreset: 'standard' } },
      [Symbol.dispose]() {},
    }
  },
}))
root.plugin(mockService('agents', {
  turnBoundaryOf: () => ({ openTurnStartSeq: null, lastTurn: 1 }),
  get: () => ({ session: {} }),
  async create(options) { created.push(options); return { agent: { id: options.sessionId }, async dispose() {} } },
}))
root.plugin(mockService('agentPresets', {
  presetForSession: () => 'standard',
  async resolve(id) { return { id: id ?? 'standard' } },
  async recompose(_ctx, id) { recomposed.push(id); return { id } },
  async mount() {},
}))
root.plugin(mockService('agentDefaultModel', { currentSelection: () => ({ provider: 'p', model: 'm' }) }))
root.plugin(mockService('workspaceRegistry', {
  get: (id) => id === 'ws-1'
    ? { id: 'ws-1', path: '/target/dir', title: 'Target', async status() { return 'ok' }, async attachSession(child) { attached.push(child) } }
    : undefined,
}))
root.plugin(mockService('tools', { definitions: () => [{ name: 'bash' }] }))

root.plugin({ name: 'dsh-fork', inject, apply })
await new Promise((resolve) => setTimeout(resolve, 100))

assert.deepEqual([...registered.keys()].sort(), ['agent-preset', 'fork-workspace'], 'commands not registered under real Cordis')

const agent = {
  id: 'session-source',
  session: {
    snapshotEvents: () => [{ type: 'tool/call', seq: 0, time: 1, data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' } }],
    append: (type, data) => { appended.push({ type, data }) },
  },
  ctx: {},
  async runMaintenance(job) { return await job() },
}

const forkResult = await registered.get('fork-workspace').handler({ agent, rawInput: 'ws-1' })
assert.equal(forkResult.kind, 'success')
assert.equal(created.length, 1)
assert.equal(created[0].meta.cwd, '/target/dir')
assert.deepEqual(attached, [forkResult.text])

const presetResult = await registered.get('agent-preset').handler({ agent, rawInput: 'cordis' })
assert.equal(presetResult.kind, 'success')
assert.deepEqual(recomposed, ['cordis'])
assert.deepEqual(appended, [{ type: 'agent-preset/selected', data: { agentPreset: 'cordis' } }])

// The fork RPC controller is mounted under real Cordis with its gateway
// binding intact, and its method answers with the plain outcome shape.
const controller = root.get('dshFork', false)
assert.ok(controller !== undefined, 'the fork RPC controller was not mounted')
assert.equal(controller.typertRemote.namespace, 'dshFork')
const rpcOutcome = await controller.fork({ sessionId: agent.id, workspaceId: 'ws-1' })
assert.equal(rpcOutcome.ok, true)
assert.equal(typeof rpcOutcome.sessionId, 'string')
assert.equal(created.length, 2)

console.log('HOST SMOKE OK: plugin activated under real Cordis; fork command, preset switch, and fork RPC all succeeded')
await root.fiber.dispose()
