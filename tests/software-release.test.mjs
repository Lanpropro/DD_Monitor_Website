import test from 'node:test'
import assert from 'node:assert/strict'
import { releaseData } from '../tools/sync-software-release.mjs'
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

test('software release sync rejects version rollback while allowing the same release', () => {
  const data = fixture()
  for (const currentTag of ['v0.6', 'v0.5.9']) {
    assert.equal(releaseData(data, { tag: currentTag }).tag, 'v0.6')
  }
  for (const currentTag of ['v0.6-hotfix.1', 'v0.7', 'v1.0']) {
    assert.throws(() => releaseData(data, { tag: currentTag }), /would decrease/)
  }
  const hotfix = fixture()
  hotfix.tag_name = 'v0.7.2-hotfix.2'
  hotfix.html_url = `${repository}/releases/tag/${hotfix.tag_name}`
  hotfix.assets[0].browser_download_url = `${repository}/releases/download/${hotfix.tag_name}/DDMonitorSetup.exe`
  assert.equal(releaseData(hotfix, { tag: 'v0.7.2-hotfix.1' }).tag, hotfix.tag_name)
  assert.throws(() => releaseData(hotfix, { tag: 'v0.7.3' }), /would decrease/)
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
