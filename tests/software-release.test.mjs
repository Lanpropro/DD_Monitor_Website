import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { releaseData, releaseHistory, guardSoftwareMirrors, updateManifest } from '../tools/sync-software-release.mjs'
import { readFileSync } from 'node:fs'

test('software introduction describes monitoring and recording with a synchronized current release', () => {
  const source = readFileSync(new URL('../docs/software.md', import.meta.url), 'utf8')
  const html = readFileSync(new URL('../docs/.vitepress/dist/software.html', import.meta.url), 'utf8')
  const release = JSON.parse(readFileSync(new URL('../docs/data/software-release.json', import.meta.url)))
  for (const text of ['直播监控室', '多路录制', '比赛二路同步插件', '共同比赛画面', '自动录制计划', '直播周表图片', '单格即时回放', '自动追帧']) assert.ok(html.includes(text), text)
  assert.ok(html.includes(release.tag))
  assert.ok(html.includes(release.release))
  assert.ok(html.includes(`当前正式版为 <strong>${release.tag}</strong>`))
  const download = readFileSync(new URL('../docs/.vitepress/dist/download.html', import.meta.url), 'utf8')
  assert.ok(download.includes(`当前正式版 <strong>${release.tag}</strong>`))
  assert.ok(download.includes(release.download))
  assert.ok(source.includes('{{ release.tag }}'))
  assert.ok(!source.includes('## 0.5：'))
  assert.ok(!source.includes('公开 v0.2 发布说明'))
})

const repository = 'https://github.com/Lanpropro/DD_Monitor_CE'

test('the timeline renders official versions newest first with one current download', () => {
  const history = JSON.parse(readFileSync(new URL('../docs/data/software-history.json', import.meta.url)))
  const latest = JSON.parse(readFileSync(new URL('../docs/data/software-release.json', import.meta.url)))
  const html = readFileSync(new URL('../docs/.vitepress/dist/changelog.html', import.meta.url), 'utf8')
  const cards = html.match(/<article\b[^>]*class="release-entry"[^>]*>[\s\S]*?<\/article>/g)
  assert.equal(cards.length, history.length)
  assert.equal(new Set(history.map(entry => entry.tag)).size, history.length)
  assert.equal(history[0].tag, latest.tag)
  assert.equal(history[0].publishedOn, latest.publishedOn)
  assert.equal(history.at(-1).tag, 'v0.1')
  assert.ok(history.some(entry => entry.tag === 'v0.7.2-hotfix.2'))
  assert.match(html, /<select aria-label="跳转到版本"/)
  for (const [i, entry] of history.entries()) {
    assert.match(entry.tag, /^v\d+\.\d+(?:\.\d+)?(?:-hotfix\.\d+)?$/)
    assert.equal(entry.release, repository + '/releases/tag/' + entry.tag)
    assert.ok(i === 0 || entry.publishedOn <= history[i - 1].publishedOn)
    assert.ok((entry.changes.length > 0 || entry.tag === latest.tag) && entry.changes.every(text => text.trim()))
    assert.ok(cards[i].includes(`发布于 ${entry.publishedOn.split('-').map(Number).join('/')}`))
    assert.ok(cards[i].includes('GitHub 原文'))
    assert.equal(cards[i].match(/<li\b/g)?.length, entry.changes.length)
    for (const item of [`id="${entry.tag}"`, `href="#${entry.tag}"`, `datetime="${entry.publishedOn}"`, `href="${entry.release}"`]) {
      assert.ok(cards[i].includes(item), item)
    }
    assert.ok(html.includes(`value="${entry.tag}"`))
    assert.equal(cards[i].includes('class="action primary"'), i === 0)
  }
  assert.ok(cards[0].includes(`href="${latest.mirror || latest.download}"`))
  assert.ok(html.includes('v0.7.2 · Hotfix 2'))
  assert.ok(html.includes('发布于 2026/12/23'))
})

test('the timeline uses the exact app history, including corrections and every point of each release', () => {
  const latest = { ...fixture('v1.2'), published_at: '2026-11-01T18:30:00Z', body: '- 不应从正文截取摘要' }
  const releases = [
    latest, fixture('v1.1'), fixture('mcp-v1.0'), fixture('diagnostics-v1.4'),
    { ...fixture('v1.4'), draft: true }, { ...fixture('v1.3'), prerelease: true }
  ]
  const points = Array.from({ length: 8 }, (_, i) => '第 ' + (i + 1) + ' 条')
  const archive = ['v1.5', 'v1.4', 'v1.3', 'v1.2', 'v1.1', 'mcp-v1.0', 'diagnostics-v1.4'].map(tag => ({
    tag, published_on: tag === 'v1.2' ? '2026-11-02' : '2026-11-01', points
  }))
  const history = releaseHistory(latest, releases, archive)
  assert.deepEqual(history.map(r => r.tag), ['v1.2', 'v1.1'])
  assert.equal(history[0].publishedOn, '2026-11-02')
  assert.equal(releaseData(latest, {}).publishedOn, history[0].publishedOn)
  assert.deepEqual(history[0].changes, points)
  archive[3].points = [...points, '同标签修订']
  assert.deepEqual(releaseHistory(latest, releases, archive)[0].changes, archive[3].points)
  assert.throws(() => releaseHistory(latest, [{ ...fixture('v1.1'), html_url: 'https://example.org' }], archive))
  assert.throws(() => releaseHistory(latest, releases, [{ ...archive[3], points: [''] }]))
  assert.throws(() => releaseHistory(latest, releases, [{ ...archive[3], published_on: 'invalid' }]))
})

test('a newly published installer can precede its history entry without inventing notes', () => {
  const latest = { ...fixture(), body: '- 发布正文' }
  const history = releaseHistory(latest, [fixture('v0.5')], [{ tag: 'v0.5', published_on: '2026-10-25', points: ['旧版'] }])
  assert.deepEqual(history[0], { tag: 'v0.6', publishedOn: '2026-11-01', release: latest.html_url, changes: [] })
  assert.deepEqual(history[1].changes, ['旧版'])
})

function fixture(tag = 'v0.6') {
  return {
    tag_name: tag, draft: false, prerelease: false,
    html_url: `${repository}/releases/tag/${tag}`, published_at: '2026-11-01T03:00:00Z',
    assets: ['DDMonitorSetup.exe'].map(name => ({
      name, state: 'uploaded', browser_download_url: `${repository}/releases/download/${tag}/${name}`,
      digest: `sha256:${'a'.repeat(64)}`
    }))
  }
}

function updateFixture(change = () => {}, tag = 'v1.1.7') {
  const latest = fixture(tag)
  const prefix = `${repository}/releases/download/${tag}/`
  function asset(name, size, sha256) {
    latest.assets.push({ name, size, state: 'uploaded', browser_download_url: prefix + name, digest: 'sha256:' + sha256 })
    return { asset_name: name, url: prefix + name, size, sha256 }
  }
  const manifest = { version: '1.1.7', revision: 1, release_tag: tag, notes: '更新说明',
    ...asset('DDMonitorCE-v1.1.7-exe.zip', 200, 'b'.repeat(64)),
    delta: asset('DDMonitorCE-v1.1.6-r0-to-v1.1.7-r1-delta.zip', 50, 'c'.repeat(64)) }
  change(manifest)
  const bytes = Buffer.from('\uFEFF' + JSON.stringify(manifest, null, 2) + '\r\n')
  asset('app-update.json', bytes.length, createHash('sha256').update(bytes).digest('hex'))
  return { latest, bytes }
}

test('software update mirror keeps the public Release bytes, including BOM, with or without a delta', async () => {
  for (const { latest, bytes } of [updateFixture(), updateFixture(data => { delete data.delta }, 'v1.1.7-hotfix.1')]) {
    const copy = await updateManifest(latest, (url, options) => {
      assert.equal(url, repository + '/releases/download/' + latest.tag_name + '/app-update.json')
      assert.equal(new Headers(options.headers).has('authorization'), false)
      return new Response(bytes)
    })
    assert.deepEqual(copy, bytes)
  }
})

test('software update mirror rejects missing, untrusted, truncated or modified manifests', async () => {
  for (const change of [
    entries => entries.pop(),
    entries => entries.push(entries.at(-1)),
    entries => { entries.at(-1).browser_download_url = 'https://example.com/app-update.json' },
    entries => { entries.at(-1).state = 'new' },
    entries => { entries.at(-1).size = 1024 * 1024 + 1 },
    entries => { entries.at(-1).digest = null }
  ]) {
    const { latest } = updateFixture()
    change(latest.assets)
    await assert.rejects(updateManifest(latest, () => assert.fail('invalid metadata must stop before download')), /asset|size/)
  }
  const { latest, bytes } = updateFixture()
  for (const response of [new Response('', { status: 404 }), new Response(bytes.subarray(1)),
    new Response(Buffer.concat([bytes, bytes])), new Response(Buffer.alloc(bytes.length))]) {
    await assert.rejects(updateManifest(latest, () => response), /HTTP|size|checksum/)
  }
})

test('software update mirror requires a matching version and unique official full and delta ZIPs', async () => {
  for (const change of [
    data => { data.release_tag = 'v1.1.6' },
    data => { data.version = '1.1.6' },
    data => { data.revision = -1 },
    data => { data.asset_name = 'DDMonitorSetup.exe' },
    data => { data.url = 'https://example.com/file.zip' },
    data => { data.size++ },
    data => { data.sha256 = 'd'.repeat(64) },
    data => { data.delta.asset_name = data.asset_name },
    data => { data.delta.url = data.url },
    data => { data.delta.sha256 = data.sha256 },
    data => { data.delta.size++ }
  ]) {
    const { latest, bytes } = updateFixture(change)
    await assert.rejects(updateManifest(latest, () => new Response(bytes)))
  }
  for (const index of [1, 2]) {
    const { latest, bytes } = updateFixture()
    latest.assets.push(latest.assets[index])
    await assert.rejects(updateManifest(latest, () => new Response(bytes)), /asset/)
  }
})

test('a new stable release needs only the installer and updates its date and checksum while preserving legacy records', () => {
  const legacyPackage = { tag: 'v0.2' }
  const result = releaseData(fixture(), { tag: 'v0.5', legacyPackage })
  assert.equal(result.tag, 'v0.6')
  assert.equal(result.publishedOn, '2026-11-01')
  assert.equal(result.packageName, 'DDMonitorSetup.exe')
  assert.equal(result.download, `${repository}/releases/download/v0.6/DDMonitorSetup.exe`)
  assert.equal(result.sha256, 'a'.repeat(64))
  assert.deepEqual(result.legacyPackage, legacyPackage)
})

test('configured ctfile installer mirror keeps the GitHub download as fallback', () => {
  const mirrors = { base: 'https://ddmonitor.top/dl/', assets: ['DDMonitorSetup.exe'] }
  const result = releaseData(fixture(), {}, mirrors)
  assert.equal(result.download, `${repository}/releases/download/v0.6/DDMonitorSetup.exe`)
  assert.equal(result.mirror, 'https://ddmonitor.top/dl/DDMonitorSetup.exe')
  const stale = releaseData(fixture(), { mirror: 'https://ddmonitor.top/dl/old.exe' }, { base: 'https://ddmonitor.top/dl/', assets: [] })
  assert.equal('mirror' in stale, false)
})

test('replaced setup and portable downloads use the official release until the revised files are verified', () => {
  const latest = fixture('v1.1.6')
  const setup = 'DDMonitorSetup.exe', portable = 'DDMonitorCE-v1.1.6-exe.zip'
  latest.assets[0].size = 373038101
  latest.assets.push({ ...latest.assets[0], name: portable, size: 507304441,
    browser_download_url: repository + '/releases/download/v1.1.6/' + portable, digest: 'sha256:' + 'b'.repeat(64) })
  const mirrors = { base: 'https://ddmonitor.top/dl/', assets: [setup, 'plugin.zip'] }
  const plugin = { name: 'plugin.zip', size: 10, fid: 'f3', fallback: 'https://github.com/example/plugin' }
  const src = { files: {
    [setup]: { fid: 'f1', name: setup, size: 373033696, fallback: latest.assets[0].browser_download_url },
    [portable]: { fid: 'f2', name: portable, size: 507292477, fallback: latest.assets[1].browser_download_url },
    'plugin.zip': { ...plugin }
  } }
  const page = releaseData(latest, {}, mirrors)
  assert.ok(guardSoftwareMirrors(latest, page, src))
  assert.equal(page.mirror, latest.html_url)
  assert.equal(page.download, latest.assets[0].browser_download_url)
  for (const asset of latest.assets) {
    assert.equal(src.files[asset.name].size, asset.size)
    assert.equal(src.files[asset.name].fallback, latest.html_url)
  }
  assert.deepEqual(src.files['plugin.zip'], plugin)
  assert.ok(guardSoftwareMirrors(latest, releaseData(latest, {}, mirrors), src))
  const verified = structuredClone(src)
  for (const asset of latest.assets) {
    Object.assign(verified.files[asset.name], { fid: 'f9', fallback: asset.browser_download_url, sha256: asset.digest.slice(7) })
  }
  const restored = releaseData(latest, page, mirrors)
  assert.equal(guardSoftwareMirrors(latest, restored, verified), false)
  assert.equal(restored.mirror, mirrors.base + setup)
  verified.files[setup].sha256 = 'c'.repeat(64)
  assert.throws(() => guardSoftwareMirrors(latest, restored, verified), /checksum/)
})

test('a published hotfix release synchronizes its exact installer URL', () => {
  const data = fixture()
  const tag = 'v0.7.2-hotfix.2'
  data.tag_name = tag
  data.html_url = `${repository}/releases/tag/${tag}`
  data.assets[0].browser_download_url = `${repository}/releases/download/${tag}/DDMonitorSetup.exe`
  const result = releaseData(data, {})
  assert.equal(result.tag, tag)
  assert.equal(result.download, data.assets[0].browser_download_url)
  data.prerelease = true
  assert.throws(() => releaseData(data, {}))
})

test('drafts, prereleases and incomplete or untrusted assets cannot be published', () => {
  for (const mutate of [
    data => { data.draft = true },
    data => { data.prerelease = true },
    data => { data.tag_name = 'v0.6-beta' },
    data => { data.assets.pop() },
    data => { data.assets[0].digest = null },
    data => { data.assets[0].state = 'new' },
    data => { data.assets[0].browser_download_url = 'https://example.com/repacked.zip' },
    data => { data.html_url = 'https://example.com/release' },
    data => { data.published_at = null }
  ]) {
    const data = fixture()
    mutate(data)
    assert.throws(() => releaseData(data, {}))
  }
})
