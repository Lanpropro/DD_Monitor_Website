import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { displayPlugins, platformGroups } from '../docs/data/plugin-display.mjs'
import release from '../docs/data/software-release.json' with { type: 'json' }
import plugins from '../docs/data/plugins.json' with { type: 'json' }

const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
const read = name => readFileSync(new URL('../docs/.vitepress/dist/' + name + '.html', import.meta.url), 'utf8')
const within = (html, pattern) => {
  const match = html.match(pattern)
  assert.ok(match, String(pattern))
  return match[0]
}

test('software overview uses the release, full-size screenshot and site-relative navigation', () => {
  const html = read('software')
  const intro = within(html, /<header class="software-intro"[\s\S]*?<\/header>/)
  assert.equal((html.match(/<h1\b/g) || []).length, 1)
  for (const href of [release.release, base + 'download', base + 'guide#启动软件', base + 'screenshots/landscape.webp']) {
    assert.ok(intro.includes(`href="${href}"`), href)
  }
  assert.ok(intro.includes(`src="${base}screenshots/landscape.webp"`))
  assert.ok(intro.includes(release.tag))
  assert.ok(!read('index').includes('class="software-intro"'))
})

test('each software and help shortcut leads to an indexed document heading', () => {
  for (const [name, className, count] of [['software', 'feature-links', 3], ['guide', 'guide-shortcuts', 4]]) {
    const page = read(name)
    const nav = within(page, new RegExp(`<nav class="${className}"[^>]*>.*?</nav>`, 's'))
    const ids = [...nav.matchAll(/href="#([^"]+)"/g)].map(m => decodeURIComponent(m[1]))
    assert.equal(new Set(ids).size, count)
    for (const id of ids) assert.ok(page.includes(`<h2 id="${id}"`), name + '#' + id)
  }
})

test('the catalog offers every category, one download path per entry and an icon for each plugin', () => {
  const page = read('plugins/index')
  assert.match(page, /type="search" aria-label="搜索插件或平台"/)
  const filters = within(page, /<div class="filters"[\s\S]*?<\/div>/)
  for (const category of new Set(displayPlugins.map(plugin => plugin.category))) assert.ok(filters.includes(category))
  assert.equal((filters.match(/aria-pressed="true"/g) || []).length, 1)
  const cards = page.match(/<article class="plugin-card">[\s\S]*?<\/article>/g)
  assert.equal(cards.length, displayPlugins.length)
  for (const [i, plugin] of displayPlugins.entries()) {
    const card = cards[i]
    const link = base + 'plugins/' + plugin.id
    assert.ok(card.includes(`href="${link}"`), plugin.id)
    assert.match(card, /class="platform-icons"|class="catalog-icon"/)
    const target = platformGroups[plugin.id] ? link + '#下载选择' : plugin.mirror || plugin.download
    assert.ok(card.includes(`href="${target}"`), plugin.id)
    const detail = read('plugins/' + plugin.id)
    if (platformGroups[plugin.id]) assert.ok(detail.includes('id="下载选择"'))
    else assert.ok(detail.includes(`href="${base}guide#安装插件"`))
  }
})

test('installer keeps mirror precedence, verification and mobile compatibility labels', () => {
  const html = read('download')
  const installer = within(html, /<section class="installer"[\s\S]*?<\/section>/)
  assert.ok(installer.includes('id="windows-安装器"'))
  assert.ok(installer.includes(`class="action primary" href="${release.mirror || release.download}"`))
  assert.ok(installer.includes(`src="${base}app-badge.png"`))
  assert.ok(within(installer, /<details[\s\S]*?<\/details>/).includes(release.sha256))
  const table = within(html, /<table class="compatibility-table"[\s\S]*?<\/table>/)
  for (const field of ['下载版本', '最低软件版本']) {
    assert.equal(table.split(`data-label="${field}"`).length - 1, plugins.length)
  }
})
