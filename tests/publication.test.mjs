import test from 'node:test'
import assert from 'node:assert/strict'
import { fingerprint } from '../tools/publication.mjs'

test('rebuild when community registration changes without a new release', () => {
  const hash = community => fingerprint('abc', { tag_name: 'v1', assets: [] }, [], {}, 'history', community)
  assert.notEqual(hash({ one: 'a' }), hash({ one: 'b' }))
})

test('publish only on official input changes, ignoring counters and prereleases', () => {
  const asset = { name: 'plugin.zip', state: 'uploaded', digest: 'A', id: 12 }
  const plugin = { tag_name: 'v2', assets: [asset] }
  const hash = (release = plugin, code = 'abc', tag = 'v1', catalog = 'pair') =>
    fingerprint(code, { tag_name: tag, assets: [] }, [release, { prerelease: true }, { draft: true }], catalog)
  assert.equal(hash(), hash({ ...plugin, assets: [{ ...asset, download_count: 2 }] }))
  assert.notEqual(hash(), hash({ ...plugin, assets: [{ ...asset, digest: 'B' }] }))
  assert.notEqual(hash(), hash(plugin, 'new'))
  assert.notEqual(hash(), hash(plugin, 'abc', 'v2'))
  assert.notEqual(hash(), hash(plugin, 'abc', 'v1', 'new'))
})

test('rebuild on a same-tag correction to the software history, ignoring installer download counts', () => {
  const hash = (historySha, downloads) => fingerprint('abc', {
    tag_name: 'v1.1.6', assets: [{ name: 'DDMonitorSetup.exe', digest: 'A', download_count: downloads }]
  }, [], {}, historySha)
  assert.equal(hash('original', 1), hash('original', 2))
  assert.notEqual(hash('original', 1), hash('corrected', 1))
})
