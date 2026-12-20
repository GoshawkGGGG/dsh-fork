/**
 * Host-half checks for the two commands.
 *
 * The harness fakes the Cordis services the plugin uses, so the branch and
 * the preset switch are exercised without a running Harness. The fork seed
 * itself comes from the Harness's own `buildForkSeed`, so the inherited
 * prefix is the real one.
 *
 * Run it from a directory whose module chain reaches the Harness packages:
 *   node --test test/host.test.mjs
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../packages/dsh-fork/lib/types/index.js'

/** Collect the commands a plugin registers. */
function harness(overrides = {}) {
  const commands = new Map()
  const created = []
  const recomposed = []
  const appended = []
  const attached = []
  const mounted = []
  let disposed = false
  const workspace = {
    id: 'ws-target',
    path: '/target/dir',
    title: 'Target',
    sessionIds: [],
    async status() { return 'ok' },
    async attachSession(id) {
      if (overrides.attachThrows === true) throw new Error('cwd mismatch')
      attached.push(id)
    },
  }
  const events = overrides.events ?? [
    { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
    { type: 'turn/end', seq: 1, time: 2, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
  const ctx = {
    logger: { warn() {} },
    // The Remote controller registers itself with the reflect service on
    // construction; the stub keeps direct instantiation possible in tests.
    reflect: { provide() {} },
    effect(fn) { fn(); return () => {} },
    plugin(cls) {
      mounted.push(cls)
      return { async dispose() {} }
    },
    commands: {
      register(definition) {
        commands.set(definition.name, definition)
        return () => commands.delete(definition.name)
      },
    },
    sessionQuery: {
      async observeSession() {
        return {
          events,
          header: { id: 'session-source', cwd: '/source/dir' },
          projections: { values: { agentPreset: 'standard' } },
          [Symbol.dispose]() {},
        }
      },
    },
    agents: {
      turnBoundaryOf: () => ({
        openTurnStartSeq: overrides.turnOpen === true ? 5 : null,
        lastTurn: 1,
      }),
      get: () => ({ session: {} }),
      async create(options) {
        created.push(options)
        return {
          agent: { id: options.sessionId },
          async dispose() { disposed = true },
        }
      },
    },
    agentPresets: {
      // undefined resolves to the deployment default, as the registry does.
      presetForSession: () => overrides.recordedPreset !== undefined ? overrides.recordedPreset : 'standard',
      async resolve(id) {
        if (overrides.resolveThrows === true) throw new Error(`preset "${id ?? ''}" is unknown`)
        return { id: id ?? 'default-preset', ...(overrides.resolvedBroken === undefined ? {} : { broken: overrides.resolvedBroken }) }
      },
      async recompose(_agentCtx, id) { recomposed.push(id); return { id } },
      async mount() {},
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'p', model: 'm' }) },
    workspaceRegistry: {
      get(id) { return id === 'ws-target' ? workspace : undefined },
    },
    tools: overrides.tools ?? { definitions: () => overrides.toolDefinitions ?? [] },
    ...overrides.ctx,
  }
  apply(ctx)
  const agent = {
    id: 'session-source',
    session: {
      snapshotEvents: () => overrides.history ?? [],
      append: (type, data) => { appended.push({ type, data }) },
    },
    ctx: {},
    async runMaintenance(job) {
      if (overrides.maintenanceBusy === true) {
        throw new Error('agent "session-source" already has active work')
      }
      return await job()
    },
  }
  return { commands, created, recomposed, appended, attached, mounted, agent, ctx, wasDisposed: () => disposed }
}

test('the branch inherits the source prefix and joins the chosen workspace', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target',
  })
  assert.equal(result.kind, 'success')
  assert.equal(h.created.length, 1)
  const options = h.created[0]
  assert.equal(options.meta.cwd, '/target/dir')
  assert.equal(options.meta.isSeeded, true)
  assert.equal(options.meta.agentPreset, 'standard')
  assert.equal(options.inheritedEventCount, 2)
  // The inherited prefix plus the seed marker and the synthetic turn end.
  assert.equal(options.seed.length, 3)
  assert.equal(options.seed[2].type, 'session/end-seed')
  assert.deepEqual(h.attached, [result.text])
})

test('a source that records no preset composes the deployment default', async () => {
  const h = harness({ recordedPreset: null })
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target',
  })
  assert.equal(result.kind, 'success')
  assert.equal(h.created[0].meta.agentPreset, 'default-preset')
})

test('the branch refuses a workspace that does not exist', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-missing',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:fork.unknown-workspace|ws-missing')
  assert.equal(h.created.length, 0)
})

test('the branch refuses a source without a completed turn', async () => {
  const h = harness({ events: [{ type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } }] })
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:fork.no-completed-turn')
  assert.equal(h.created.length, 0)
})

test('the preset switch records the selection when the history stays callable', async () => {
  const h = harness({
    history: [{ type: 'tool/call', seq: 0, time: 1, data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' } }],
    toolDefinitions: [{ name: 'bash' }],
  })
  const result = await h.commands.get('agent-preset').handler({
    agent: h.agent,
    rawInput: 'cordis',
  })
  assert.equal(result.kind, 'success')
  assert.equal(result.text, 'Switched the agent preset to cordis.')
  assert.deepEqual(h.recomposed, ['cordis'])
  assert.deepEqual(h.appended, [{ type: 'agent-preset/selected', data: { agentPreset: 'cordis' } }])
})

test('the switch succeeds and reports the tools the new preset no longer provides', async () => {
  const h = harness({
    history: [{ type: 'tool/call', seq: 0, time: 1, data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' } }],
    toolDefinitions: [{ name: 'read_file' }],
  })
  const result = await h.commands.get('agent-preset').handler({
    agent: h.agent,
    rawInput: 'cordis',
  })
  assert.equal(result.kind, 'success')
  assert.equal(result.text, 'Switched the agent preset to cordis. This preset no longer provides: bash.')
  // No rollback: the selection stands and the missing tools are only reported.
  assert.deepEqual(h.recomposed, ['cordis'])
  assert.deepEqual(h.appended, [{ type: 'agent-preset/selected', data: { agentPreset: 'cordis' } }])
})

test('the switch reports the missing tools when the tool registry exposes getAll', async () => {
  const h = harness({
    history: [{ type: 'tool/call', seq: 0, time: 1, data: { turn: 1, step: 1, callId: 'c1', name: 'bash', arguments: '{}' } }],
    tools: { getAll: () => [{ name: 'read_file' }] },
  })
  const result = await h.commands.get('agent-preset').handler({
    agent: h.agent,
    rawInput: 'cordis',
  })
  assert.equal(result.kind, 'success')
  assert.equal(result.text, 'Switched the agent preset to cordis. This preset no longer provides: bash.')
})

test('the branch mounts the preset the caller chose', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target minimal',
  })
  assert.equal(result.kind, 'success')
  assert.equal(h.created[0].meta.agentPreset, 'minimal')
})

test('the branch cuts at the requested turn end when a turn is named', async () => {
  // Two completed turns; a branch naming turn 1 must exclude turn 2 entirely.
  const h = harness({
    events: [
      { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 2, data: { turn: 1, reason: { kind: 'completed' } } },
      { type: 'turn/start', seq: 2, time: 3, data: { turn: 2 } },
      { type: 'turn/end', seq: 3, time: 4, data: { turn: 2, reason: { kind: 'completed' } } },
    ],
  })
  // The turn rides the RPC request, the way the intercepted button sends it.
  const controller = new h.mounted[0](h.ctx)
  const outcome = await controller.fork({ sessionId: 'session-source', workspaceId: 'ws-target', turn: 1 })
  assert.equal(outcome.ok, true)
  // Inherited prefix ends at turn 1's turn/end (seq 1); turn 2 is excluded.
  assert.equal(h.created[0].inheritedEventCount, 2)
  assert.equal(h.created[0].seed[0].seq, 0)
  assert.equal(h.created[0].seed[1].seq, 1)
})

test('the branch refuses a turn that never completed', async () => {
  const h = harness({
    events: [
      { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 2, data: { turn: 1, reason: { kind: 'completed' } } },
      { type: 'turn/start', seq: 2, time: 3, data: { turn: 2 } },
    ],
  })
  const controller = new h.mounted[0](h.ctx)
  const outcome = await controller.fork({ sessionId: 'session-source', workspaceId: 'ws-target', turn: 2 })
  assert.equal(outcome.ok, false)
  assert.equal(outcome.code, 'fork.no-completed-turn')
  assert.equal(h.created.length, 0)
})

test('a busy agent refuses the switch without touching the composition', async () => {
  const h = harness({ maintenanceBusy: true })
  const result = await h.commands.get('agent-preset').handler({
    agent: h.agent,
    rawInput: 'cordis',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:preset.busy')
  assert.deepEqual(h.recomposed, [])
  assert.deepEqual(h.appended, [])
})

test('an unexpected job failure propagates instead of reporting busy', async () => {
  const h = harness()
  h.agent.runMaintenance = async () => { throw new Error('projection exploded') }
  await assert.rejects(
    h.commands.get('agent-preset').handler({ agent: h.agent, rawInput: 'cordis' }),
    /projection exploded/,
  )
  assert.deepEqual(h.appended, [])
})

test('the switch is refused while a turn is running', async () => {
  const h = harness({ turnOpen: true })
  const result = await h.commands.get('agent-preset').handler({
    agent: h.agent,
    rawInput: 'cordis',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:preset.turn-running')
  assert.deepEqual(h.recomposed, [])
  assert.deepEqual(h.appended, [])
})

test('a non-numeric event seq is refused as bad input', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target standard abc',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:fork.bad-seq|abc')
  assert.equal(h.created.length, 0)
})

test('a numeric second token stays an event seq for backward compatibility', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target 1',
  })
  assert.equal(result.kind, 'success')
  assert.equal(h.created[0].inheritedEventCount, 2)
})

test('extra command arguments are refused', async () => {
  const h = harness()
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target 1 2',
  })
  assert.equal(result.kind, 'error')
  assert.equal(result.text, '@dsh-fork:fork.too-many-parts')
  assert.equal(h.created.length, 0)
})

test('a failed workspace attach disposes the branch', async () => {
  const h = harness({ attachThrows: true })
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target',
  })
  assert.equal(result.kind, 'error')
  assert.match(result.text, /^@dsh-fork:fork\.attach-failed\|/)
  assert.equal(h.wasDisposed(), true)
  assert.deepEqual(h.attached, [])
})

test('the inherited prefix never contains a command/run', async () => {
  // A composer-invoked fork records its own command/run after the last
  // completed turn; the boundary must stop before it so the child never
  // replays a command whose done event stayed behind in the source.
  const h = harness({
    events: [
      { type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 2, data: { turn: 1, reason: { kind: 'completed' } } },
      { type: 'command/run', seq: 2, time: 3, data: { commandId: 'c1', name: 'fork-workspace', source: 'composer' } },
    ],
  })
  const result = await h.commands.get('fork-workspace').handler({
    agent: h.agent,
    rawInput: 'ws-target',
  })
  assert.equal(result.kind, 'success')
  // The boundary stayed at the turn end: two inherited events, no command/run.
  assert.equal(h.created[0].inheritedEventCount, 2)
  assert.ok(h.created[0].seed.every(event => event.type !== 'command/run'))
})

test('apply mounts the fork RPC controller', () => {
  const h = harness()
  assert.equal(h.mounted.length, 1)
  assert.equal(h.mounted[0].name, 'DshForkController')
})
