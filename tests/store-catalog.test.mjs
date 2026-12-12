import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mirrorCatalog } from '../tools/mirror-store-catalog.mjs'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const key = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url').toString('base64')
const repository = 'Lanpropro/DD_Monitor_Plugins'
const origin = `https://raw.githubusercontent.com/${repository}/store-catalog/catalog/`
const mirror = 'https://ddmonitor.top/catalog/'
const now = 1800000000

function signed(channel, changes = {}) {
  const bytes = Buffer.from(JSON.stringify({ schema: 1, repository, channel, generated_at: now,
    releases: [{ tag_name: 'demo-v1.0', prerelease: false }], ...changes }))
  const payload = bytes.toString('base64')
  const signature = sign(null, bytes, privateKey).toString('base64')
  return Buffer.from(JSON.stringify({ payload, signature }, null, 2) + '\n')
}

function pair(generated_at = now) {
  return [signed('stable', { generated_at }), signed('preview', { generated_at })]
}

async function fixture(t) {
  t.mock.method(console, 'warn', () => {})
  t.mock.method(console, 'log', () => {})
  const directory = await mkdtemp(join(tmpdir(), 'ddm-catalog-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const read = channel => readFile(join(directory, channel + '.json'))
  async function run(source, backup = [], signingKey = key) {
    const files = new Map([[origin + 'stable.json', source[0]], [origin + 'preview.json', source[1]],
      [mirror + 'stable.json', backup[0]], [mirror + 'preview.json', backup[1]]])
    return mirrorCatalog(directory, async url => {
      assert.ok(files.has(url))
      const body = files.get(url)
      if (body instanceof Error) throw body
      return body ? new Response(body) : new Response(null, { status: 404 })
    }, signingKey || undefined, now)
  }
  return { read, run }
}

test('both signed files are mirrored byte for byte, including whitespace', async t => {
  const { read, run } = await fixture(t)
  const current = pair()
  await run(current, pair(now - 10))
  assert.deepEqual(await read('stable'), current[0])
  assert.deepEqual(await read('preview'), current[1])
})

test('preserve the current signed pair on network, partial rollout, rollback or conflicting timestamps', async t => {
  const { read, run } = await fixture(t)
  const existing = pair()
  for (const source of [[], [new Error('offline')], ['invalid', signed('preview')], [signed('stable')], pair(now - 10),
    [signed('stable', { generated_at: now + 1 }), signed('preview')],
    [signed('stable', { releases: [{ tag_name: 'other-v2.0' }] }), signed('preview')]]) {
    await run(source, existing)
    assert.deepEqual(await read('stable'), existing[0])
    assert.deepEqual(await read('preview'), existing[1])
  }
})

test('skip the initial deployment only on four explicit 404 responses', async t => {
  const { read, run } = await fixture(t)
  await run([], [], null)
  assert.match(console.warn.mock.calls[0].arguments[0], /initial mirror/)
  await assert.rejects(run([], [new Error('timeout')]))
  await assert.rejects(run([], [signed('stable')]))
  await assert.rejects(read('stable'), { code: 'ENOENT' })
})

test('reject unverifiable files without writing either channel', async t => {
  const { read, run } = await fixture(t)
  const changed = JSON.parse(signed('stable'))
  changed.payload = JSON.parse(signed('stable', { generated_at: now - 1 })).payload
  for (const invalid of [Buffer.alloc(4 * 1024 * 1024 + 1), JSON.stringify(changed), signed('preview'),
    signed('stable', { repository: 'unknown' }), signed('stable', { schema: 2 }),
    signed('stable', { generated_at: now + 601 }), signed('stable', { generated_at: now - 14 * 86400 - 1 }),
    signed('stable', { releases: [] }), signed('stable', { releases: [{ draft: true }] }),
    signed('stable', { releases: [{ prerelease: true }] })]) {
    await assert.rejects(run([invalid, signed('preview')]))
  }
  await assert.rejects(run(pair(), [], Buffer.alloc(32).toString('base64')))
  await assert.rejects(read('preview'), { code: 'ENOENT' })
})

test('Pages stages the mirror after building the site and before validating and uploading it', async () => {
  const workflow = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8')
  const sync = workflow.indexOf('node tools/mirror-store-catalog.mjs')
  assert.ok(sync > 0 && workflow.indexOf('npm run build') < sync && sync < workflow.indexOf('npm test'))
  assert.ok(sync < workflow.indexOf('actions/upload-pages-artifact'))
})
