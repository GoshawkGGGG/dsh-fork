/**
 * Refusal-copy checks: the Host commands return machine-readable refusal
 * codes and the browser half localizes them. These tests evaluate the real
 * `translateRefusal` implementation extracted from the bundle, so a template
 * placeholder that no branch replaces (for example `{tools}`) fails here.
 *
 *   node --test test/refusal.test.mjs
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

/**
 * Extract the dictionary and the translator from the single-file browser
 * bundle. The extraction is structural: if the bundle's layout changes the
 * extraction fails loudly instead of testing a stale copy.
 */
async function loadRefusalParts() {
  const source = await readFile(new URL('../packages/dsh-fork/client.mjs', import.meta.url), 'utf8')
  const start = source.indexOf('const DICTIONARIES = {')
  assert.notEqual(start, -1, 'DICTIONARIES not found in client.js')
  const fnStart = source.indexOf('function translateRefusal(text, t) {')
  assert.notEqual(fnStart, -1, 'translateRefusal not found in client.js')
  const end = source.indexOf('\n    }', fnStart)
  assert.notEqual(end, -1, 'translateRefusal body end not found')
  const block = source.slice(start, end + '\n    }'.length)
  const { DICTIONARIES, translateRefusal } = new Function(
    `${block}\nreturn { DICTIONARIES, translateRefusal };`,
  )()
  return { DICTIONARIES, translateRefusal }
}

/** The single-argument locale lookup the translator uses. */
function tFor(dictionary) {
  return (key) => dictionary[key] ?? key
}

test('every refusal code renders without leftover placeholders in en and zh', async () => {
  const { DICTIONARIES, translateRefusal } = await loadRefusalParts()
  const reference = Object.keys(DICTIONARIES.en).filter((key) => key.startsWith('refusal.'))
  for (const locale of Object.keys(DICTIONARIES)) {
    const dictionary = DICTIONARIES[locale]
    const t = tFor(dictionary)
    // Every refusal code the Host can emit must have a localized template in
    // every shipped language, so no language falls back to a raw code.
    for (const key of reference) {
      assert.ok(typeof dictionary[key] === 'string', `${locale} is missing refusal template ${key}`)
    }
    const codes = Object.keys(dictionary).filter((key) => key.startsWith('refusal.'))
    assert.ok(codes.length > 0, `no refusal codes in ${locale}`)
    for (const key of codes) {
      const code = key.slice('refusal.'.length)
      // A uniform two-parameter payload exercises both substitution branches;
      // codes that take fewer parameters simply ignore the extras.
      const rendered = translateRefusal(`@dsh-fork:${code}|FIRST|SECOND`, t)
      assert.ok(!rendered.includes('{'), `${locale} ${code} left a placeholder: ${rendered}`)
      assert.notEqual(rendered, key, `${locale} ${code} was not translated`)
    }
  }
})

test('the broken-preset refusal names the preset and the reason', async () => {
  const { DICTIONARIES, translateRefusal } = await loadRefusalParts()
  const rendered = translateRefusal('@dsh-fork:preset.broken|ptc|bad yaml', tFor(DICTIONARIES.en))
  assert.ok(rendered.includes('"ptc"'), rendered)
  assert.ok(rendered.includes('bad yaml'), rendered)
})

test('an unknown code degrades to its detail, and plain errors pass through', async () => {
  const { DICTIONARIES, translateRefusal } = await loadRefusalParts()
  const t = tFor(DICTIONARIES.en)
  assert.equal(translateRefusal('@dsh-fork:foo.bar|xyz', t), 'xyz')
  assert.equal(translateRefusal('plain error', t), 'plain error')
  assert.equal(translateRefusal(undefined, t), undefined)
})
