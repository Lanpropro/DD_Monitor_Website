import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const dist = resolve(import.meta.dirname, '../docs/.vitepress/dist')
const read = file => readFileSync(resolve(dist, file), 'utf8')
const plugins = JSON.parse(readFileSync(new URL('../docs/data/plugins.json', import.meta.url)))
const guides = ['guide', 'guide/plugins', 'guide/platforms', 'guide/faq', 'guide/feedback', 'guide/contribute']
const routes = ['', 'software', 'download', 'changelog', ...guides, 'plugins/', 'plugins/bili_live', ...plugins.map(p => `plugins/${p.id}`)]

test('all content pages show the software brand, link to its repository and end titles with the registered name', () => {
  for (const route of routes) {
    const file = route === '' ? 'index.html' : route.endsWith('/') ? `${route}index.html` : `${route}.html`
    const html = read(file)
    const header = html.match(/<header[\s\S]*?<\/header>/)?.[0]
    assert.match(header, /<span[^>]*>DD 监控室 CE<\/span>/, file)
    assert.match(html, /<title>[^<]+个人工具助手<\/title>/, file)
    assert.ok(header?.includes('href="https://github.com/Lanpropro/DD_Monitor_CE"'), file)
    assert.ok(!header.includes('href="https://github.com/Lanpropro/DD_Monitor_Website"'), file)
  }
})

test('the homepage title identifies the registered site and the software', () => {
  const home = read('index.html')
  assert.equal(home.match(/<title>(.*?)<\/title>/)?.[1], 'DD 监控室 CE · 多平台直播同屏观看｜个人工具助手')
  assert.match(read('index.html'), /<meta name="description" content="[^"]*多平台直播同屏观看[^"]*"/)
})

test('the initial homepage head exposes the Bing and Google ownership verification tags', () => {
  const head = read('index.html').match(/<head>[\s\S]*?<\/head>/)?.[0]
  assert.ok(head)
  assert.ok(head.includes('<meta name="msvalidate.01" content="D61A2B4684282295EBCEC08CE03541F6">'))
  assert.ok(head.includes('<meta name="google-site-verification" content="DcaYRcnYrK1c7coKJIsiQzx5su8JjqrCVy4jUXPM3uM">'))
})

test('all content pages have a unique production canonical URL matching the sitemap', () => {
  const sitemap = read('sitemap.xml')
  const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])
  assert.equal(locations.length, routes.length)
  assert.equal(new Set(locations).size, routes.length)
  for (const route of routes) {
    const file = route === '' ? 'index.html' : route.endsWith('/') ? `${route}index.html` : `${route}.html`
    const html = read(file)
    const url = `https://ddmonitor.top/${route}`
    const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)].map(match => match[1])
    assert.deepEqual(canonicals, [url], file)
    assert.ok(locations.includes(url), `missing sitemap URL: ${url}`)
    assert.ok(!html.includes('name="robots" content="noindex"'))
  }
  assert.ok(!sitemap.includes('/DD_Monitor_Website/'))
  assert.ok(!sitemap.includes('preview.ddmonitor.top'))
  assert.ok(!sitemap.includes('/404'))
  assert.ok(!sitemap.includes('/public/'))
})

test('robots allows crawling and advertises the production sitemap while the error page is not indexed', () => {
  const robots = read('robots.txt')
  assert.match(robots, /User-agent: \*/)
  assert.match(robots, /Allow: \//)
  assert.ok(!robots.includes('Disallow: /'))
  assert.ok(robots.includes('Sitemap: https://ddmonitor.top/sitemap.xml'))
  for (const page of ['404.html', 'public/ASSETS.html', 'public/platforms/README.html']) {
    assert.ok(read(page).includes('name="robots" content="noindex"'))
    assert.ok(!read(page).includes('rel="canonical"'))
  }
})
