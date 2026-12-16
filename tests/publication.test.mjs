import test from 'node:test'
import assert from 'node:assert/strict'
import { fingerprint } from '../tools/publication.mjs'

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
