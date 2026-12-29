import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { EMPTY_MIRRORS, loadMirrors, mirrorUrl } from './ctfile-mirrors.mjs'

const repository = 'https://github.com/Lanpropro/DD_Monitor_CE'
const stableTag = /^v\d+\.\d+(?:\.\d+)?(?:-hotfix\.\d+)?$/

function versionInfo(latest) {
  const tag = latest.tag_name
  if (latest.draft || latest.prerelease || !stableTag.test(tag)) throw new Error('Expected a stable software release')
  if (latest.html_url !== `${repository}/releases/tag/${tag}`) throw new Error('Unexpected release repository')
  const published = Date.parse(latest.published_at)
  if (!/^\d{4}-\d{2}-\d{2}/.test(latest.published_at) || !Number.isFinite(published)) throw new Error('Missing publication date')
  // 与本体的历史记录一致，按 UTC+8 显示发布日期。
  const publishedOn = new Date(published + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
  return { tag, publishedOn, release: latest.html_url }
}

// 只展示有公开正式 Release 的本体记录，按软件的原顺序保留每条要点。
export function releaseHistory(latest, releases, history) {
  const published = new Map()
  for (const release of [latest, ...releases]) {
    if (release.draft || release.prerelease || !stableTag.test(release.tag_name)) continue
    const info = versionInfo(release)
    published.set(info.tag, info)
  }
  const entries = []
  for (const { tag, published_on, points } of history) {
    if (!published.has(tag)) continue
    if (!/^\d{4}-\d{2}-\d{2}$/.test(published_on) || !Array.isArray(points) || !points.length ||
        !points.every(point => typeof point === 'string' && point.trim())) {
      throw new Error(`Invalid software history entry: ${tag}`)
    }
    entries.push({ ...published.get(tag), publishedOn: published_on, changes: points })
    published.delete(tag)
  }
  if (!entries.length) throw new Error('Missing published software history')
  // 正式包可能先于软件的历史记录发布，此时只提供原文和下载入口。
  if (published.has(latest.tag_name)) entries.unshift({ ...published.get(latest.tag_name), changes: [] })
  return entries
}

function releaseAsset(latest, name) {
  const matches = latest.assets.filter(item => item.name === name)
  const value = matches[0]
  if (matches.length !== 1 || value.state !== 'uploaded' ||
      value.browser_download_url !== `${repository}/releases/download/${latest.tag_name}/${name}` ||
      !/^sha256:[a-f0-9]{64}$/.test(value.digest)) {
    throw new Error(`Missing or invalid release asset: ${name}`)
  }
  return { name, download: value.browser_download_url, sha256: value.digest.slice(7), size: value.size }
}

// Mirror the original bytes only after checking the manifest and its ZIPs against the same Release.
export async function updateManifest(latest, request = fetch) {
  const { tag, release } = versionInfo(latest)
  const asset = releaseAsset(latest, 'app-update.json')
  if (!Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > 1024 * 1024) {
    throw new Error('Invalid update manifest size')
  }
  const response = await request(asset.download, { signal: AbortSignal.timeout(30000) })
  if (response.status !== 200) throw new Error(`Update manifest lookup failed: HTTP ${response.status}`)
  const bytes = Buffer.alloc(asset.size)
  let size = 0
  for await (const chunk of response.body) {
    if (size + chunk.length > asset.size) throw new Error('Update manifest exceeds release size')
    bytes.set(chunk, size)
    size += chunk.length
  }
  if (size !== asset.size || createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
    throw new Error('Update manifest size or checksum mismatch')
  }
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  const [version, hotfix] = tag.slice(1).split('-hotfix.')
  if (data.release_tag !== tag || data.version !== version || !Number.isSafeInteger(data.revision) ||
      data.revision < 0 || (hotfix && data.revision !== Number(hotfix)) ||
      ('release_url' in data && data.release_url !== release)) {
    throw new Error('Update manifest does not match the official release')
  }
  function checkZip(entry, pattern) {
    if (!pattern.test(entry?.asset_name)) throw new Error('Invalid update ZIP name')
    const zip = releaseAsset(latest, entry.asset_name)
    if (entry.url !== zip.download || entry.sha256 !== zip.sha256 || entry.size !== zip.size ||
        !Number.isSafeInteger(zip.size) || zip.size <= 0 || zip.size > 1024 ** 3) {
      throw new Error('Update ZIP does not match release asset: ' + zip.name)
    }
  }
  checkZip(data, /^DDMonitorCE-[0-9A-Za-z.-]+-exe\.zip$/)
  if ('delta' in data) checkZip(data.delta, /^DDMonitorCE-[0-9A-Za-z.-]+-delta\.zip$/)
  return bytes
}

export function releaseData(latest, current, mirrors = EMPTY_MIRRORS) {
  const { tag, publishedOn } = versionInfo(latest)
  const installer = releaseAsset(latest, 'DDMonitorSetup.exe')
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

// /dl/ checks the expected length before redirecting. Keep the old fid until
// the archiver publishes a new, fully verified object for the same filename.
export function guardSoftwareMirrors(latest, page, manifest) {
  const { tag, release } = versionInfo(latest)
  let changed = false
  for (const name of ['DDMonitorSetup.exe', `DDMonitorCE-${tag}-exe.zip`]) {
    const entry = manifest.files[name]
    const asset = latest.assets.find(item => item.name === name)
    if (!entry || !asset) continue
    if (asset.state !== 'uploaded' || asset.browser_download_url !== `${repository}/releases/download/${tag}/${name}`
      || !Number.isSafeInteger(asset.size) || asset.size <= 0 || !/^sha256:[a-f0-9]{64}$/.test(asset.digest)) {
      throw new Error('Invalid official mirror reference: ' + name)
    }
    if (entry.size === asset.size && entry.fallback !== release) {
      if (entry.sha256 && 'sha256:' + entry.sha256 !== asset.digest) {
        throw new Error('Mirror checksum mismatch: ' + name)
      }
      continue
    }
    entry.size = asset.size
    entry.fallback = release
    if (name === page.packageName) page.mirror = release
    changed = true
  }
  return changed
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const headers = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  async function api(path) {
    const response = await fetch('https://api.github.com/repos/Lanpropro/DD_Monitor_CE/' + path, {
      headers, signal: AbortSignal.timeout(30000)
    })
    if (!response.ok) throw new Error(`Release lookup failed: ${path} HTTP ${response.status}`)
    return response.json()
  }
  const file = new URL('../docs/data/software-release.json', import.meta.url)
  const current = JSON.parse(await readFile(file, 'utf8'))
  const mirrors = await loadMirrors()
  const latest = await api('releases/latest')
  const result = releaseData(latest, current, mirrors)
  const update = await updateManifest(latest)
  const manifestFile = new URL('../docs/public/ctfile-manifest.json', import.meta.url)
  const manifest = await readFile(manifestFile, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
  })
  if (manifest) {
    const data = JSON.parse(manifest)
    if (guardSoftwareMirrors(latest, result, data)) {
      await writeFile(manifestFile, JSON.stringify(data, null, 2) + '\n')
      console.warn('Using GitHub release for stale software mirrors')
    }
  }
  const historyFile = new URL('../docs/data/software-history.json', import.meta.url)
  const archive = await api('contents/ddm/assets/release-history.json?ref=main')
  const history = JSON.parse(Buffer.from(archive.content, 'base64').toString('utf8'))
  const releases = []
  for (let page = 1; ; page++) {
    const batch = await api(`releases?per_page=100&page=${page}`)
    releases.push(...batch)
    if (batch.length < 100) break
  }
  const entries = releaseHistory(latest, releases, history)
  await writeFile(historyFile, JSON.stringify(entries, null, 2) + '\n')
  await writeFile(file, JSON.stringify(result, null, 2) + '\n')
  await writeFile(new URL('../docs/public/app-update.json', import.meta.url), update)
  console.log(`Software release synchronized: ${result.tag}`)
}
