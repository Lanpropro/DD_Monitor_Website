import { createHash } from 'node:crypto'
import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { fetchCommunityIndex } from './community-authors.mjs'

const pages = 'https://lanpropro.github.io/DD_Monitor_Website/sync/current.json'

export function fingerprint(commit, software, plugins, catalogs, historySha, community) {
  const releases = [software, ...plugins.filter(r => !r.draft && !r.prerelease)]
    .map(r => [r.tag_name, r.published_at, r.assets.map(a => [a.name, a.state, a.digest, a.id]).sort()])
  return createHash('sha256').update(JSON.stringify([commit, releases, catalogs, historySha, community])).digest('hex')
}

async function api(path) {
  const response = await fetch('https://api.github.com/repos/Lanpropro/' + path, {
    headers: process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}, signal: AbortSignal.timeout(30000)
  })
  if (!response.ok) throw new Error('GitHub metadata unavailable: ' + response.status)
  return response.json()
}

async function check() {
  const [software, history, files, community] = await Promise.all([
    api('DD_Monitor_CE/releases/latest'),
    api('DD_Monitor_CE/contents/ddm/assets/release-history.json?ref=main'),
    api('DD_Monitor_Plugins/contents/catalog?ref=store-catalog'),
    fetchCommunityIndex()
  ])
  if (!history?.sha) throw new Error('Missing software release history SHA')
  const catalogs = {}
  for (const name of ['stable.json', 'preview.json']) {
    const file = files.find(f => f.name === name)
    if (!file?.sha) throw new Error('Missing signed catalog ' + name)
    catalogs[name] = file.sha
  }
  const plugins = []
  for (let page = 1; ; page++) {
    const batch = await api('DD_Monitor_Plugins/releases?per_page=100&page=' + page)
    plugins.push(...batch)
    if (batch.length < 100) break
  }
  const commit = process.env.GITHUB_SHA
  const key = fingerprint(commit, software, plugins, catalogs, history.sha, community)
  let publish = true
  if (process.env.GITHUB_EVENT_NAME === 'schedule') {
    try {
      const response = await fetch(pages, { signal: AbortSignal.timeout(15000) })
      if (response.ok) publish = (await response.json()).key !== key
    } catch {
      console.warn('Cannot compare with Pages. Rebuild and verify both sites.')
    }
  }
  console.log(publish ? 'Build both sites' : 'No release, history, catalog or source changes')
  await mkdir('work', { recursive: true })
  await writeFile('work/inputs.json', JSON.stringify({ key, commit, catalogs, software: software.tag_name }))
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'publish=' + publish + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await check()
