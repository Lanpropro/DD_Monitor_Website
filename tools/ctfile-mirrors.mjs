import { readFile } from 'node:fs/promises'

export const EMPTY_MIRRORS = Object.freeze({ base: '', assets: [] })

export function mirrorUrl(name, mirrors) {
  if (!mirrors || !mirrors.base || !Array.isArray(mirrors.assets) || !mirrors.assets.includes(name)) return undefined
  return new URL(encodeURIComponent(name), mirrors.base).href
}

export async function loadMirrors(file = new URL('../docs/data/ctfile-mirrors.json', import.meta.url)) {
  let raw
  try {
    raw = JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return EMPTY_MIRRORS
    throw error
  }
  if (typeof raw.base !== 'string' || !raw.base.startsWith('https://') || !raw.base.endsWith('/') ||
      !Array.isArray(raw.assets) || raw.assets.some(asset => typeof asset !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(asset))) {
    throw new Error('Invalid ctfile mirror config')
  }
  return raw
}
