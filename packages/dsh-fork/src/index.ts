/**
 * Host half of the session-branching plugin.
 *
 * The `dshFork` Remote namespace (`DshForkController`) is a plain RPC: the
 * browser's fork dialog mounts the generated contribution from this package's
 * `./remote` export through the public `ctx.remote.$mount()` API — the same
 * runtime mounting the official Client assembly uses — and calls the method
 * through `ctx.get('remote.dshFork')`. Branching is not a session action, so
 * nothing is written to any session's log. The Typert contract artifacts
 * (`lib/typert.host.js`, `lib/typert.remote-client.js`) are produced by
 * `@deepseek-ai/dsh-typert-generator` from the `TypertRemoteService` surface
 * below; the `./typert` export lets the Host gateway register the provider.
 *
 * The `fork-workspace` command keeps the same capability reachable from the
 * composer and scripts, recording `command/run` + `command/done` like every
 * command. `agent-preset` switches a session's agent preset.
 *
 * Refusals are machine-readable: the text is `@dsh-fork:<code>|<detail>`, and
 * the browser half localizes the code.
 */

import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import { SessionSeq, SessionLogOffset, buildForkSeed } from '@deepseek-ai/dsh-session'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { scopeOf } from '@deepseek-ai/dsh-scope'
import type { ForkOutcome, ForkRequest } from './types.ts'

export type * from './types.ts'

/** Prefix of every machine-readable refusal this plugin returns. */
const REFUSAL_MARKER = '@dsh-fork:'

/**
 * Services this plugin needs. A profile without one of them keeps the plugin
 * inactive instead of failing at boot.
 */
export const inject = [
  'commands',
  'sessionQuery',
  'agents',
  'agentPresets',
  'agentDefaultModel',
  'workspaceRegistry',
  'tools',
]

/**
 * Mount the two commands and the fork RPC controller.
 * @param ctx - the Host plugin context.
 */
export function apply(ctx: any): void {
  ctx.effect(() => {
    const disposeFork = ctx.commands.register({
      name: 'fork-workspace',
      description: 'Branch this session into another workspace.',
      input: { hint: '<workspace-id> [preset-id] [event-seq]' },
      handler: (invocation: any) => forkIntoWorkspace(ctx, invocation),
    })
    const disposePreset = ctx.commands.register({
      name: 'agent-preset',
      description: "Switch this session's agent preset.",
      input: { hint: '<preset-id>' },
      handler: (invocation: any) => switchAgentPreset(ctx, invocation),
    })
    return () => {
      disposeFork()
      disposePreset()
    }
  }, 'dsh-fork: commands')
  ctx.effect(() => {
    const fiber = ctx.plugin(DshForkController)
    return () => {
      void fiber.dispose()
    }
  }, 'dsh-fork: fork RPC')
}

/**
 * Host service behind the browser's `remote.dshFork` namespace. A branch is
 * carried by a plain RPC instead of a session command so creating one never
 * writes events into the source session — the inherited prefix stays exactly
 * the conversation, and no child can inherit a dangling `command/run` from
 * the very action that created it.
 */
export class DshForkController extends TypertRemoteService {
  static inject = ['agents', 'agentPresets', 'agentDefaultModel', 'sessionQuery', 'tools', 'workspaceRegistry']

  constructor(ctx: Context) {
    super(ctx, 'dshFork')
  }

  /**
   * Branch one session into a workspace and optional preset.
   * @param request - the source session, target workspace, optional preset,
   *   and optional exact cut.
   * @returns a plain outcome object; `ok: false` carries a refusal code the
   *   browser localizes.
   */
  @Remote('fork')
  async fork(request: ForkRequest): Promise<ForkOutcome> {
    const outcome = await performFork(this.ctx, request.sessionId, {
      workspaceId: request.workspaceId,
      ...(typeof request.presetId === 'string' && request.presetId !== '' ? { presetId: request.presetId } : {}),
      ...(request.seq === undefined ? {} : { seq: request.seq }),
      ...(request.turn === undefined ? {} : { turn: request.turn }),
    })
    return outcome.ok === true
      ? { ok: true, sessionId: outcome.childId }
      : { ok: false, code: outcome.code, ...(outcome.detail === undefined ? {} : { detail: outcome.detail }) }
  }
}

/**
 * Build one machine-readable refusal.
 * @param code - the stable refusal code the client localizes.
 * @param detail - optional raw detail, usually a Host error message.
 * @returns the command outcome.
 */
function refuse(code: string, detail?: string): { kind: string; text: string } {
  return {
    kind: 'error',
    text: detail === undefined ? `${REFUSAL_MARKER}${code}` : `${REFUSAL_MARKER}${code}|${detail}`,
  }
}

/**
 * The inclusive event seq of the source's latest completed turn, extended
 * across the standalone events that follow it, stopping before a `command/run`
 * so the in-flight fork command never joins the inherited prefix.
 * @param events - the source's committed events, in sequence order.
 * @returns the boundary seq, or undefined when no turn has completed.
 */
function latestCompletedPrefixBoundary(events: any[]): any {
  const lastTurnEnd = events.findLast(event => event.type === 'turn/end')
  if (lastTurnEnd === undefined) return undefined
  let boundary = lastTurnEnd.seq
  for (const next of events.slice(boundary + 1)) {
    if (next.type === 'turn/start'
      || (next.type === 'user/message' && next.surfaceOp === 'append')
      || next.type === 'agent/inbox/spliced'
      || next.type === 'command/run') break
    boundary = next.seq
  }
  return boundary
}

/**
 * The completed turn/end seq of one turn number, as the official branch
 * button targets it (`data-turn-tail` carries the turn, not the seq).
 * @param events - the source's committed events, in sequence order.
 * @param turn - the turn number the button sits on.
 * @returns that turn's turn/end seq, or undefined when the turn never completed.
 */
function completedTurnBoundary(events: any[], turn: number): any {
  const end = events.findLast(event => event.type === 'turn/end' && event.data?.turn === turn)
  return end?.seq
}

/**
 * Read one command's input as a workspace identity, an optional preset, and
 * an optional exact cut.
 * @param rawInput - the text following the command name.
 * @returns the parsed request, or the refusal it failed with.
 */
function parseForkRequest(rawInput: string): any {
  const parts = rawInput.trim().split(/\s+/u).filter(part => part !== '')
  const workspaceId = parts[0]
  if (workspaceId === undefined || workspaceId === '') {
    return { error: refuse('fork.no-workspace-id') }
  }
  if (parts.length > 3) {
    return { error: refuse('fork.too-many-parts') }
  }
  let presetId
  let atSeqToken
  if (parts.length >= 2) {
    if (/^\d+$/u.test(parts[1])) atSeqToken = parts[1]
    else presetId = parts[1]
  }
  if (parts.length === 3) {
    if (atSeqToken !== undefined) return { error: refuse('fork.too-many-parts') }
    atSeqToken = parts[2]
  }
  let atSeq
  if (atSeqToken !== undefined) {
    try {
      atSeq = SessionSeq(Number(atSeqToken))
    } catch {
      return { error: refuse('fork.bad-seq', atSeqToken) }
    }
  }
  return { workspaceId, presetId, seq: atSeq }
}

/**
 * Branch the receiving session into the named workspace (command path).
 * @param ctx - the Host plugin context.
 * @param invocation - the command invocation naming the receiving agent.
 * @returns the command outcome; the success text carries the child session id.
 */
async function forkIntoWorkspace(ctx: any, invocation: any): Promise<any> {
  const request = parseForkRequest(invocation.rawInput)
  if ('error' in request) return request.error
  const outcome = await performFork(ctx, invocation.agent.id, request)
  if (outcome.ok === true) return { kind: 'success', text: outcome.childId }
  return refuse(outcome.code, outcome.detail)
}

/**
 * Branch one session into a workspace and optional preset. Shared by the
 * command path so both surfaces stay identical.
 * @param ctx - the Host plugin context.
 * @param sourceSessionId - the session to branch.
 * @param request - the target workspace, optional preset, optional exact cut.
 * @returns `{ ok: true, childId }` or `{ ok: false, code, detail? }`.
 */
async function performFork(ctx: any, sourceSessionId: string, request: any): Promise<any> {
  const target = ctx.workspaceRegistry.get(request.workspaceId)
  if (target === undefined) {
    return { ok: false, code: 'fork.unknown-workspace', detail: request.workspaceId }
  }
  if (await target.status() !== 'ok') {
    return { ok: false, code: 'fork.missing-dir', detail: request.workspaceId }
  }

  let observed
  try {
    observed = await ctx.sessionQuery.observeSession(sourceSessionId)
  } catch (error) {
    return { ok: false, code: 'fork.read-failed', detail: message(error) }
  }
  try {
    // An explicit cut (seq, or the intercepted button's turn) must resolve on
    // its own; falling through to the fallback would silently branch the
    // whole session when the named turn never completed.
    let boundary
    if (request.seq !== undefined) {
      boundary = request.seq
    } else if (request.turn !== undefined) {
      boundary = completedTurnBoundary(observed.events, request.turn)
      if (boundary === undefined) return { ok: false, code: 'fork.no-completed-turn' }
    } else {
      boundary = latestCompletedPrefixBoundary(observed.events)
    }
    if (boundary === undefined || observed.events[boundary]?.seq !== boundary) {
      return request.seq === undefined && request.turn === undefined
        ? { ok: false, code: 'fork.no-completed-turn' }
        : { ok: false, code: 'fork.event-missing', detail: String(request.seq ?? request.turn) }
    }
    const seed = buildForkSeed(observed.events, boundary)
    let resolved
    try {
      const sourceAgent = ctx.agents.get(sourceSessionId)
      resolved = await ctx.agentPresets.resolve(
        request.presetId ?? ctx.agentPresets.presetForSession(sourceAgent?.session) ?? undefined,
      )
    } catch (error) {
      return { ok: false, code: 'preset.resolve-failed', detail: message(error) }
    }
    if (resolved.broken !== undefined) {
      return { ok: false, code: 'preset.broken', detail: `${resolved.id}|${resolved.broken}` }
    }
    const { provider, model } = ctx.agentDefaultModel.currentSelection()
    const childId = brandString(`session-${randomUUID()}`)
    let handle
    try {
      handle = await ctx.agents.create({
        sessionId: childId,
        seed,
        inheritedEventCount: SessionLogOffset(boundary + 1),
        meta: {
          cwd: target.path,
          isSeeded: true,
          agentPreset: resolved.id,
        },
        agentOptions: { provider, model },
        setup: async (agentCtx: any) => {
          installModelSelection(agentCtx)
          await ctx.agentPresets.mount(agentCtx, resolved.id)
        },
      })
    } catch (error) {
      return { ok: false, code: 'fork.create-failed', detail: message(error) }
    }
    try {
      await target.attachSession(childId)
    } catch (error) {
      await handle.dispose()
      return { ok: false, code: 'fork.attach-failed', detail: message(error) }
    }
    return { ok: true, childId }
  } finally {
    observed[Symbol.dispose]()
  }
}

/**
 * Switch the receiving session's agent preset.
 * @param ctx - the Host plugin context.
 * @param invocation - the command invocation naming the receiving agent.
 * @returns the command outcome; the success text carries the applied preset id.
 */
async function switchAgentPreset(ctx: any, invocation: any): Promise<any> {
  const presetId = invocation.rawInput.trim()
  if (presetId === '') {
    return refuse('preset.empty-input')
  }
  const agent = invocation.agent
  const boundary = ctx.agents.turnBoundaryOf(agent.session)
  if (boundary.openTurnStartSeq !== null) {
    return refuse('preset.turn-running')
  }
  const current = ctx.agentPresets.presetForSession(agent.session)
  if (current === presetId) return { kind: 'success', text: presetId }
  let resolved
  try {
    resolved = await ctx.agentPresets.resolve(presetId)
  } catch (error) {
    return refuse('preset.resolve-failed', message(error))
  }
  if (resolved.broken !== undefined) {
    return refuse('preset.broken', `${presetId}|${resolved.broken}`)
  }

  return await runExclusive(agent, async () => {
    let applied
    try {
      applied = await ctx.agentPresets.recompose(agent.ctx, presetId)
    } catch (error) {
      return refuse('preset.recompose-failed', message(error))
    }
    agent.session.append('agent-preset/selected', { agentPreset: applied.id })
    const missing = missingHistoryTools(ctx, agent)
    return {
      kind: 'success',
      text: missing.length > 0
        ? `Switched the agent preset to ${applied.id}. This preset no longer provides: ${missing.join(', ')}.`
        : `Switched the agent preset to ${applied.id}.`,
    }
  })
}

/**
 * Run one job while the agent admits no other work, so a switch cannot race a
 * prompt that is on its way in.
 * @param agent - the agent whose exclusive maintenance window is used.
 * @param job - the work to run inside that window.
 * @returns the job's outcome.
 */
async function runExclusive(agent: any, job: () => Promise<any>): Promise<any> {
  try {
    return await agent.runMaintenance(job)
  } catch (error) {
    if (error instanceof Error && error.message.includes('already has active work')) {
      return refuse('preset.busy')
    }
    throw error
  }
}

/**
 * Tools this session's history already invoked that the agent can no longer
 * call under its current composition.
 * @param ctx - the Host plugin context.
 * @param agent - the agent whose history and visible tools are read.
 * @returns the missing tool names, in lexical order.
 */
function missingHistoryTools(ctx: any, agent: any): string[] {
  const used = new Set<string>()
  for (const event of agent.session.snapshotEvents()) {
    if (event.type === 'tool/call') used.add(event.data.name)
  }
  if (used.size === 0) return []
  const visible = new Set(visibleToolNames(ctx, scopeOf(agent.ctx)))
  return [...used].filter(name => !visible.has(name)).sort()
}

/**
 * The tool names a scope can see. The tool registry renamed this listing
 * between DSH releases, so both spellings are accepted.
 * @param ctx - the Host plugin context.
 * @param scope - the viewing scope.
 * @returns the visible tool names.
 */
function visibleToolNames(ctx: any, scope: any): string[] {
  const tools = ctx.tools as any
  const list = typeof tools.getAll === 'function'
    ? tools.getAll(scope)
    : tools.definitions(scope)
  return list.map((definition: any) => definition.name)
}

/**
 * Read an error as one line of text.
 * @param error - the thrown value.
 * @returns its message.
 */
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
