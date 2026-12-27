import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { EMPTY_MIRRORS, loadMirrors, mirrorUrl } from './ctfile-mirrors.mjs'

const repository = 'https://github.com/Lanpropro/DD_Monitor_CE'
const stableTag = /^v\d+\.\d+(?:\.\d+)?(?:-hotfix\.\d+)?$/

function versionInfo(latest) {
  const tag = latest.tag_name
  if (latest.draft || latest.prerelease || !stableTag.test(tag)) throw new Error('Expected a stable software release')
  if (latest.html_url !== `${repository}/releases/tag/${tag}`) throw new Error('Unexpected release repository')
  const publishedOn = latest.published_at?.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedOn)) throw new Error('Missing publication date')
  return { tag, publishedOn, release: latest.html_url }
}

// 新版本先摘取发布说明中的要点。已经整理过的历史摘要保留原文。
export function releaseHistory(latest, releases, history) {
  const saved = new Set(history.map(item => item.tag))
  const additions = []
  for (const release of [latest, ...releases]) {
    if (release.draft || release.prerelease || !stableTag.test(release.tag_name)) continue
    const info = versionInfo(release)
    if (saved.has(info.tag)) continue
    const changes = (release.body || '').split(/\r?\n/)
      .filter(line => /^[-*] /.test(line) && !/https?:|sha-?256|<[^>]+>/i.test(line))
      .map(line => line.slice(2).replace(/\*\*|`/g, '').trim())
      .filter(Boolean).slice(0, 5)
    if (!changes.length) changes.push('本版的更新内容和升级说明请见完整发布说明。')
    saved.add(info.tag)
    additions.push({ ...info, changes })
  }
  return [...additions, ...history].sort((a, b) => b.publishedOn.localeCompare(a.publishedOn))
}

export function releaseData(latest, current, mirrors = EMPTY_MIRRORS) {
  const { tag, publishedOn } = versionInfo(latest)
  function asset(name) {
    const value = latest.assets.find(item => item.name === name)
    if (!value || value.state !== 'uploaded' || value.browser_download_url !== `${repository}/releases/download/${tag}/${name}` || !/^sha256:[a-f0-9]{64}$/.test(value.digest)) {
      throw new Error(`Missing or invalid release asset: ${name}`)
    }
    return { name, download: value.browser_download_url, sha256: value.digest.slice(7) }
  }
  const installer = asset('DDMonitorSetup.exe')
  const result = {
    ...current,
    verifiedOn: publishedOn,
    publishedOn,
    tag,
    download: installer.download,
    packageName: installer.name,
    release: latest.html_url,
    sha256: installer.sha256
  }
  const mirror = mirrorUrl(installer.name, mirrors)
  if (mirror) result.mirror = mirror
  else delete result.mirror
  return result
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const headers = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const response = await fetch('https://api.github.com/repos/Lanpropro/DD_Monitor_CE/releases/latest', {
    headers, signal: AbortSignal.timeout(30000)
  })
  if (!response.ok) throw new Error(`Release lookup failed: HTTP ${response.status}`)
  const file = new URL('../docs/data/software-release.json', import.meta.url)
  const current = JSON.parse(await readFile(file, 'utf8'))
  const mirrors = await loadMirrors()
  const latest = await response.json()
  const result = releaseData(latest, current, mirrors)
  const historyFile = new URL('../docs/data/software-history.json', import.meta.url)
  const history = JSON.parse(await readFile(historyFile, 'utf8'))
  if (history[0]?.tag !== result.tag) {
    // Pages 构建不会回写源码，补齐上次整理至今的所有正式版。
    const releases = []
    for (let page = 1; ; page++) {
      const res = await fetch(`https://api.github.com/repos/Lanpropro/DD_Monitor_CE/releases?per_page=100&page=${page}`, {
        headers, signal: AbortSignal.timeout(30000)
      })
      if (!res.ok) throw new Error(`Release history lookup failed: HTTP ${res.status}`)
      const batch = await res.json()
      releases.push(...batch)
      if (batch.length < 100 || batch.some(item => item.tag_name === history[0]?.tag)) break
    }
    const entries = releaseHistory(latest, releases, history)
    await writeFile(historyFile, JSON.stringify(entries, null, 2) + '\n')
  }
  await writeFile(file, JSON.stringify(result, null, 2) + '\n')
  console.log(`Software release synchronized: ${result.tag}`)
}
