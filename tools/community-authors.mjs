import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const api = 'https://api.github.com/repos/Lanpropro/DD_Monitor_Plugins/'

async function github(path, request) {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}
  const response = await request(api + path, { headers, signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error('Community registry lookup failed: HTTP ' + response.status)
  return response.json()
}

export function communityIndex(files) {
  return Object.fromEntries(files.filter(file => /^[a-z][a-z0-9_]*\.json$/.test(file.name)).map(file => {
    if (!/^[a-f0-9]{40}$/.test(file.sha)) throw new Error('Invalid community registration SHA')
    return [file.name.slice(0, -5), file.sha]
  }))
}

export async function fetchCommunityIndex(request = fetch) {
  return communityIndex(await github('contents/community?ref=main', request))
}

async function portrait(login, files, directory, request) {
  const existing = files.find(file => ['png', 'jpg', 'webp', 'gif'].some(ext => file === login + '.' + ext))
  if (existing) return existing
  const response = await request('https://avatars.githubusercontent.com/' + login + '?s=96&v=4', {
    signal: AbortSignal.timeout(15000)
  })
  if (!response.ok) throw new Error('Contributor portrait lookup failed: ' + login)
  const image = Buffer.from(await response.arrayBuffer())
  const format = image.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png'
    : image.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg'
    : /^GIF8[79]a/.test(image.toString('ascii', 0, 6)) ? 'gif'
    : image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null
  if (!format || image.length > 1024 * 1024) throw new Error('Invalid contributor portrait: ' + login)
  const file = login + '.' + format
  await writeFile(join(directory, file), image)
  return file
}

// Only credit published plugins. Read each registration at its listed blob SHA.
export async function syncCommunityAuthors(plugins, index, directory, request = fetch) {
  const files = await readdir(directory)
  const authors = new Map()
  for (const plugin of plugins) {
    delete plugin.communityAuthor
    delete plugin.communityAvatar
    if (!Object.hasOwn(index, plugin.id)) continue
    const blob = await github('git/blobs/' + index[plugin.id], request)
    const record = JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8'))
    const login = /^([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/[\w.-]+$/i.exec(record.repository)?.[1]
    if (record.id !== plugin.id || !login || login.toLowerCase() !== record.author?.toLowerCase()) {
      throw new Error('Invalid community author: ' + plugin.id)
    }
    const key = login.toLowerCase()
    if (!authors.has(key)) {
      const avatar = await portrait(login, files, directory, request).catch(error => {
        console.warn('Using initial for ' + login + ' – ' + error.message)
        return null
      })
      authors.set(key, { communityAuthor: login, communityAvatar: avatar })
    }
    Object.assign(plugin, authors.get(key))
  }
}
