import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EMPTY_MIRRORS, loadMirrors, mirrorUrl } from '../tools/ctfile-mirrors.mjs'

test('mirror URLs are limited to configured asset names', () => {
  const mirrors = { base: 'https://ddmonitor.top/dl/', assets: ['chzzk_live-1.0.zip'] }
  assert.equal(mirrorUrl('chzzk_live-1.0.zip', mirrors), 'https://ddmonitor.top/dl/chzzk_live-1.0.zip')
  assert.equal(mirrorUrl('other.zip', mirrors), undefined)
  assert.equal(mirrorUrl('chzzk_live-1.0.zip', EMPTY_MIRRORS), undefined)
})

test('the committed ctfile mirror list uses safe asset names', async () => {
  const config = await loadMirrors()
  assert.match(config.base, /^https:\/\/[^/]+\/dl\/$/)
  assert.ok(config.assets.length > 0)
  assert.ok(config.assets.every(name => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)))
})

test('invalid mirror config is rejected', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ctfile-mirrors-'))
  try {
    const file = join(directory, 'mirrors.json')
    await writeFile(file, JSON.stringify({ base: 'http://example.com/dl/', assets: ['x.zip'] }))
    await assert.rejects(loadMirrors(file), /Invalid ctfile mirror config/)
    await writeFile(file, JSON.stringify({ base: 'https://example.com/dl/', assets: ['../x'] }))
    await assert.rejects(loadMirrors(file), /Invalid ctfile mirror config/)
  } finally {
    await rm(directory, { recursive: true })
  }
})
