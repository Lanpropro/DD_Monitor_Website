import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root,path),'utf8')

test('the website is independent from plugin source and keeps original release destinations', () => {
  assert.equal(existsSync(resolve(root,'plugins')),false)
  assert.equal(existsSync(resolve(root,'tools/build_plugins.py')),false)
  const plugins = JSON.parse(read('docs/data/plugins.json'))
  for (const plugin of plugins) assert.ok(plugin.download.startsWith('https://github.com/Lanpropro/DD_Monitor_Plugins/releases/download/'))
  const release = JSON.parse(read('docs/data/software-release.json'))
  assert.ok(release.download.startsWith('https://github.com/Lanpropro/DD_Monitor_CE/releases/download/'))
  assert.ok(read('docs/.vitepress/config.mjs').includes("process.env.SITE_BASE || '/DD_Monitor_Website/'"))
  const home = read('docs/.vitepress/dist/index.html')
  assert.ok(home.includes(`${process.env.SITE_BASE || '/DD_Monitor_Website/'}wall/01.webp`))
  assert.ok(!home.includes('href="/DD_Monitor_Plugins/'))
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.scripts.dev,'npm run docs:dev')
  assert.ok(!JSON.stringify(pkg).includes('file:../'))
})

test('deployment supports stable release synchronization and validates before publishing', () => {
  assert.ok(read('.github/workflows/ci.yml').includes('workflow_dispatch:'))
  const workflow = read('.github/workflows/pages.yml')
  assert.ok(workflow.includes('workflow_dispatch:'))
  assert.match(workflow, /push:\s+branches: \[main\]/)
  assert.ok(workflow.includes("cron: '0,30 * * * *'"))
  assert.ok(workflow.includes('node tools/sync-software-release.mjs'))
  assert.ok(workflow.indexOf('node tools/sync-software-release.mjs') < workflow.indexOf('npm run build'))
  assert.ok(workflow.includes('node tools/sync-plugin-releases.mjs'))
  assert.ok(workflow.indexOf('node tools/sync-plugin-releases.mjs') < workflow.indexOf('npm run build'))
  assert.ok(workflow.includes("github.ref == 'refs/heads/main'"))
  assert.ok(workflow.includes('path: docs/.vitepress/dist'))
  assert.match(workflow, /SITE_BASE: \/\s*\n/)
  assert.ok(workflow.includes('python3 tools/tencent-bundle.py'))
  assert.ok(workflow.indexOf('python3 tools/tencent-bundle.py') < workflow.indexOf('actions/upload-pages-artifact'))
  assert.match(workflow, /if: needs\.build\.outputs\.publish == 'true'/)
  for (const path of ['.github/workflows/ci.yml','.github/workflows/pages.yml']) {
    assert.ok(read(path).includes('npm run build')); assert.ok(read(path).includes('npm test'))
  }
  assert.ok(existsSync(resolve(root,'LICENSE')))
})

test('Pages uses the project base and plugin links follow the configured deployment path', () => {
  const config = read('docs/.vitepress/config.mjs')
  assert.ok(config.includes('href: `${base}app-icon.png`'))
  const workflow = read('.github/workflows/pages.yml')
  assert.match(workflow, /^\s*SITE_BASE: \/DD_Monitor_Website\/\s*$/m)
  const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
  const home = read('docs/.vitepress/dist/index.html')
  assert.ok(home.includes(`data-source="${base}wall/56.webp"`))
  if (base === '/') assert.ok(!home.includes('/DD_Monitor_Website/assets/'))
  const catalog = read('docs/.vitepress/dist/plugins/index.html')
  assert.ok(catalog.includes(`href="${base}plugins/bili_watchlater"`))
  const detail = read('docs/.vitepress/dist/plugins/bili_watchlater.html')
  for (const html of [catalog, detail]) {
    const styles = [...html.matchAll(/<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/g)]
    assert.ok(styles.length > 0)
    for (const [, href] of styles) {
      assert.ok(href.startsWith(base), href)
      assert.ok(existsSync(resolve(root, 'docs/.vitepress/dist', href.slice(base.length))), href)
    }
  }
})

test('the cover pairs the badge icon with the release link and keeps the title text-only', () => {
  const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
  const home = read('docs/.vitepress/dist/index.html')
  const brand = home.match(/<div class="hero-brand"[^>]*>(.*?)<\/div>/s)?.[1]
  assert.ok(brand?.includes(`src="${base}app-badge.png"`))
  assert.match(brand, /<img[^>]*alt=""[^>]*>\s*<a class="release-badge"/)
  assert.match(home, /<h1 id="hero-title"[^>]*>DD 监控室 <span>CE<\/span><\/h1>/)
  const image = readFileSync(resolve(root, 'docs/.vitepress/dist/app-badge.png'))
  assert.equal(image.readUInt32BE(16), 256)
  assert.equal(image.readUInt32BE(20), 256)
  const css = read('docs/.vitepress/theme/opening.css')
  assert.match(css, /\.hero-brand\s*\{[^}]*--logo-size: clamp\(85px, 8vw, 140px\)[^}]*margin-top: calc\(var\(--logo-size\) \* -\.2\)/)
  assert.match(css, /\.hero-brand img\s*\{[^}]*width: var\(--logo-size\); height: auto/)
  assert.match(css, /@media \(max-width: 840px\)[^@]*\.hero-brand\s*\{[^}]*--logo-size: 75px/)
})

test('the browser tab, header and software previews share the default app icon', () => {
  const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
  const home = read('docs/.vitepress/dist/index.html')
  assert.ok(home.includes(`rel="icon" type="image/png" href="${base}app-icon.png"`))
  for (const className of ['VPNavBarTitle', 'window-label', 'mini-brand']) {
    const section = home.match(new RegExp(`class="[^"]*\\b${className}\\b[^"]*"[^>]*>[\\s\\S]*?<img[^>]+>`))?.[0]
    assert.ok(section?.includes(`src="${base}app-icon.png"`), className)
  }
  const source = readFileSync(resolve(root, 'docs/public/app-icon.png'))
  assert.deepEqual(readFileSync(resolve(root, 'docs/.vitepress/dist/app-icon.png')), source)
})
