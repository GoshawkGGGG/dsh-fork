/**
 * Static contract check: every Cordis service a half uses must be declared in
 * that half's `inject`, because Cordis refuses access to an undeclared service
 * at runtime (`cannot get property "<name>" without inject`). A mocked harness
 * cannot catch a missing declaration, so this reads the sources directly.
 *
 *   node --test test/inject-contract.test.mjs
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

/** Cordis built-ins that need no injection. */
const BUILT_IN = new Set(['effect', 'logger', 'on', 'get', 'inject', 'plugin'])

/** Read one source file's declared inject list. */
function declaredInjects(source, marker) {
  const start = source.indexOf(marker)
  assert.notEqual(start, -1, `inject declaration not found: ${marker}`)
  const open = source.indexOf('[', start)
  const close = source.indexOf(']', open)
  return [...source.slice(open, close).matchAll(/'([^']+)'/gu)].map((match) => match[1])
}

/** Strip comments so documentation prose is never scanned as code use. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/(^|[^:])\/\/[^\n]*/gu, '$1')
}

/** Collect `ctx.<name>` uses, plus `ctx.remote.<namespace>` uses. */
function usedServices(rawSource) {
  const source = stripComments(rawSource)
  const used = new Set()
  for (const match of source.matchAll(/\bctx\.([a-zA-Z]+)/gu)) {
    if (!BUILT_IN.has(match[1])) used.add(match[1])
  }
  const namespaces = new Set()
  for (const match of source.matchAll(/\bctx\.remote\.([a-zA-Z]+)/gu)) {
    namespaces.add(match[1])
  }
  // Namespaces the plugin mounts itself through the public ctx.remote.$mount()
  // API are installed at runtime, not injected: the official Client assembly
  // mounts official namespaces the same way with only 'remote' injected, and
  // the dialog reads its own namespace through ctx.get at call time.
  if (source.includes('ctx.remote.$mount')) namespaces.delete('dshFork')
  return { used: [...used], namespaces: [...namespaces] }
}

test('Host half declares every service it uses', async () => {
  const source = await readFile(new URL('../packages/dsh-fork/src/index.ts', import.meta.url), 'utf8')
  const declared = new Set(declaredInjects(source, 'export const inject'))
  const { used } = usedServices(source)
  for (const service of used) {
    assert.ok(declared.has(service), `index.js uses ctx.${service} but inject does not declare '${service}'`)
  }
})

test('Client half declares every service and Remote namespace it uses', async () => {
  const source = await readFile(new URL('../packages/dsh-fork/client.mjs', import.meta.url), 'utf8')
  const declared = new Set(declaredInjects(source, 'export const inject'))
  const { used, namespaces } = usedServices(source)
  for (const service of used) {
    assert.ok(declared.has(service), `client.js uses ctx.${service} but inject does not declare '${service}'`)
  }
  for (const namespace of namespaces) {
    assert.ok(declared.has(`remote.${namespace}`), `client.js uses ctx.remote.${namespace} but inject does not declare 'remote.${namespace}'`)
  }
})
