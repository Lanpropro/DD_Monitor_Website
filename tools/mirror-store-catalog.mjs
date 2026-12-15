import { createPublicKey, verify } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repository = 'Lanpropro/DD_Monitor_Plugins'
const origin = `https://raw.githubusercontent.com/${repository}/store-catalog/catalog/`
const mirror = 'https://ddmonitor.top/catalog/'
const publicKey = 'cMAWXdIEmvgTHkG7Qne4MkpdZeWha6TgcT6yr5BocEQ='
const limit = 4 * 1024 * 1024
const decoder = new TextDecoder('utf-8', { fatal: true })

function decode(value) {
  const bytes = Buffer.from(value, 'base64')
  if (!bytes.length || bytes.toString('base64') !== value) throw new Error('Invalid catalog encoding')
  return bytes
}

async function readFileFrom(url, channel, request, key, now) {
  const response = await request(url, { redirect: 'error', signal: AbortSignal.timeout(30000) })
  if (response.status === 404) return null
  if (response.status !== 200) throw new Error(`Catalog lookup failed: HTTP ${response.status}`)
  let size = 0
  const chunks = []
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > limit) throw new Error('Catalog exceeds 4 MiB')
    chunks.push(chunk)
  }
  const bytes = Buffer.concat(chunks)
  const envelope = JSON.parse(decoder.decode(bytes))
  const payload = decode(envelope.payload)
  if (!verify(null, payload, key, decode(envelope.signature))) throw new Error('Invalid catalog signature')
  const data = JSON.parse(decoder.decode(payload))
  const timestamp = data.generated_at
  if (data.schema !== 1 || data.repository !== repository || data.channel !== channel ||
      !Number.isSafeInteger(timestamp) || timestamp < now - 14 * 86400 || timestamp > now + 600 ||
      !Array.isArray(data.releases) || !data.releases.length ||
      data.releases.some(item => !item?.tag_name || item.draft || (channel === 'stable' && item.prerelease))) {
    throw new Error('Invalid or expired store catalog')
  }
  return { bytes, timestamp }
}

async function readPair(base, request, key, now) {
  const [stable, preview] = await Promise.all(['stable', 'preview'].map(channel =>
    readFileFrom(base + channel + '.json', channel, request, key, now)))
  if (!stable && !preview) return null
  if (!stable || !preview || stable.timestamp !== preview.timestamp) throw new Error('Incomplete catalog generation')
  return { stable: stable.bytes, preview: preview.bytes, timestamp: stable.timestamp }
}

export async function mirrorCatalog(directory, request = fetch, keyBase64 = publicKey, now = Math.floor(Date.now() / 1000)) {
  const key = createPublicKey({ format: 'jwk', key: {
    kty: 'OKP', crv: 'Ed25519', x: decode(keyBase64).toString('base64url')
  } })
  // Pages replaces the entire deployment, so keep the verified previous generation on source errors.
  const [source, current] = await Promise.allSettled([origin, mirror].map(base => readPair(base, request, key, now)))
  if (source.value === null && current.value === null) {
    console.warn('::warning::Store catalogs are not published yet. Skipping initial mirror.')
    return
  }
  let selected = source.value
  if (current.value && (!selected || selected.timestamp <= current.value.timestamp)) {
    if (!selected || !selected.stable.equals(current.value.stable) || !selected.preview.equals(current.value.preview)) {
      console.warn('::warning::Store source unavailable, older or conflicting. Retaining deployed signed catalogs.')
    }
    selected = current.value
  }
  if (!selected) throw new Error('No complete verified store catalog pair. Keep the previous Pages deployment.')
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'stable.json'), selected.stable)
  await writeFile(join(directory, 'preview.json'), selected.preview)
  console.log(`Verified store catalogs: ${new Date(selected.timestamp * 1000).toISOString()}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mirrorCatalog(fileURLToPath(new URL('../docs/.vitepress/dist/catalog/', import.meta.url)))
}
