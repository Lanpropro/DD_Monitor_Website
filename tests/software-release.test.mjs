import test from 'node:test'
import assert from 'node:assert/strict'
import { releaseData, releaseHistory } from '../tools/sync-software-release.mjs'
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
    assert.ok(entry.changes.length > 0 && entry.changes.every(text => text.trim()))
    assert.equal(cards[i].match(/<li\b/g)?.length, entry.changes.length)
    for (const item of [`id="${entry.tag}"`, `href="#${entry.tag}"`, `datetime="${entry.publishedOn}"`, `href="${entry.release}"`]) {
      assert.ok(cards[i].includes(item), item)
    }
    assert.ok(html.includes(`value="${entry.tag}"`))
    assert.equal(cards[i].includes('class="action primary"'), i === 0)
  }
  assert.ok(cards[0].includes(`href="${latest.mirror || latest.download}"`))
})

test('release history fills gaps without duplicating edited notes or importing unrelated tools', () => {
  const make = (tag, date, body) => ({
    ...fixture(), tag_name: tag, html_url: repository + '/releases/tag/' + tag, published_at: date, body
  })
  const previous = [{ tag: 'v1.0', publishedOn: '2026-10-01', changes: ['人工摘要'] }]
  const latest = make('v1.2', '2026-10-03', '## 功能\n- **新增**回放\n- https://example.org\n- SHA256: ...\n- <img>\n- 修复声音')
  const history = releaseHistory(latest, [
    latest, make('v1.0', '2026-10-01', '- 旧版'), make('v1.1', '2026-10-02', ''),
    make('mcp-v1.0', '2026-10-03'), make('diagnostics-v1.4', '2026-10-03'),
    { ...make('v1.3', '2026-10-04'), draft: true }, { ...make('v1.4', '2026-10-05'), prerelease: true }
  ], previous)
  assert.deepEqual(history.map(r => r.tag), ['v1.2', 'v1.1', 'v1.0'])
  assert.deepEqual(history[0].changes, ['新增回放', '修复声音'])
  assert.ok(history[1].changes.length)
  assert.deepEqual(history[2].changes, ['人工摘要'])
  assert.throws(() => releaseHistory(latest, [{ ...make('v1.1', '2026-10-02'), html_url: 'https://example.org' }], []))
})

function fixture() {
  const tag = 'v0.6'
  return {
    tag_name: tag, draft: false, prerelease: false,
    html_url: `${repository}/releases/tag/${tag}`, published_at: '2026-11-01T03:00:00Z',
    assets: ['DDMonitorSetup.exe'].map(name => ({
      name, state: 'uploaded', browser_download_url: `${repository}/releases/download/${tag}/${name}`,
      digest: `sha256:${'a'.repeat(64)}`
    }))
  }
}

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
