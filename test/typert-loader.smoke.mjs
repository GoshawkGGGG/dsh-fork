/**
 * Official typert-loader integration smoke: the production Host loads the
 * `./typert` export through `@deepseek-ai/dsh-typert-loader` (a native dynamic
 * import of lib/typert.host.js from the installed directory), validates the
 * manifest, and registers it into `ctx.typert.local`. A failure here is what
 * breaks the whole gateway in production, so this smoke exercises exactly that
 * path — not a hand-instantiated controller.
 *
 *   node test/typert-loader.smoke.mjs
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Context, Service } from '@deepseek-ai/cordis'

const registryMod = await import('@deepseek-ai/dsh-typert-registry')
const loaderMod = await import('@deepseek-ai/dsh-typert-loader')

function mockService(name, value) {
  return class extends Service {
    constructor(ctx) { super(ctx, name); Object.assign(this, value) }
  }
}

const root = new Context()
// The loader resolves plugin packages from the config-tree anchor, which the
// production boot sets on the root context; the mirror here is the repo root.
root.baseUrl = new URL('../', import.meta.url).href
process.on('unhandledRejection', (error) => {
  console.error('UNHANDLED:', error?.message)
  process.exitCode = 1
})

// The cordis loader service: the typert loader reads its entries to decide
// which installed packages qualify. One entry named dsh-fork mirrors an
// installed plugin.
root.plugin(mockService('loader', {
  entries: () => [{ options: { name: 'dsh-fork' }, fiber: { state: 2 }, disabled: false }],
}))

// The real typert registry, provided as the 'typert' service.
root.plugin(registryMod.TypertRegistry)
await new Promise(resolve => setTimeout(resolve, 50))
assert.ok(root.get('typert', false) !== undefined, 'the typert registry service did not start')

// The real typert loader, configured for exactly this package the way the
// production boot configures it.
root.plugin({ name: 'typert-loader-under-test', inject: loaderMod.inject, apply: loaderMod.apply }, { packages: ['dsh-fork'] })

await new Promise(resolve => setTimeout(resolve, 400))

// The gateway reads strict definitions from ctx.typert.local: the manifest
// must be registered and answer for the fork endpoint.
const typert = root.get('typert')
const strict = typert.local.get('dshFork/fork')
assert.ok(strict !== undefined, 'the dshFork/fork strict definition was not registered by the loader')
assert.equal(strict.service, 'dshFork')
assert.equal(strict.method, 'fork')
assert.equal(strict.parameters[0].wire, 'request')
assert.equal(strict.result.mode, 'strict', 'the generated result codec must be strict')

// The manifest's schemas must be runtime-parseable: exercise the generated codec.
const parsed = strict.parameters[0].codec.create().parse({ sessionId: 's1', workspaceId: 'w1' })
assert.equal(parsed.sessionId, 's1')

// The exported manifest must name this package (validateTypertManifest rule).
const hostSource = await readFile(new URL('../packages/dsh-fork/lib/typert.host.js', import.meta.url), 'utf8')
assert.match(hostSource, /package: 'dsh-fork'/u, 'the generated manifest must declare package dsh-fork')

console.log('TYPERT LOADER SMOKE OK: the official loader imported, validated, and registered the dshFork/fork manifest; strict codecs parse')
await root.fiber.dispose()
