import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, relative, dirname } from 'node:path'
import { runInNewContext } from 'node:vm'
import { displayPlugins, platformGroups } from '../docs/data/plugin-display.mjs'
import { createAppearanceToggle } from '../docs/.vitepress/theme/appearance.mjs'
import { TOUR_CHAPTERS, TOUR_DURATION, viewingTourFrame } from '../docs/.vitepress/theme/viewing-tour.mjs'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root, path), 'utf8').replace(/\r\n/g, '\n')
const plugins = JSON.parse(read('docs/data/plugins.json'))
const dist = resolve(root, 'docs/.vitepress/dist')
const base = process.env.SITE_BASE || '/DD_Monitor_Website/'

test('the shared footer shows both filing links and the homepage can reach the QQ group', () => {
  assert.deepEqual(readFileSync(resolve(dist, 'gongan.png')), readFileSync(resolve(root, 'docs/public/gongan.png')))
  for (const page of ['index.html', 'download.html', 'software.html', 'guide.html', 'plugins/index.html']) {
    const html = readFileSync(resolve(dist, page), 'utf8')
    const footer = html.match(/<footer class="VPFooter[^"]*"[^>]*>[\s\S]*?<\/footer>/)?.[0]
    assert.ok(footer, `${page} should have a footer`)
    assert.match(footer, /href="https:\/\/space\.bilibili\.com\/193559518"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/)
    assert.ok(footer.includes('B 站主页'))
    assert.match(footer, /<span id="qq-feedback" tabindex="-1">QQ 群：1137444883<\/span>/)
    assert.match(footer, /<a href="https:\/\/beian\.miit\.gov\.cn\/"[^>]*>浙ICP备2026109212号-1<\/a>/)
    const police = footer.match(/<a href="https:\/\/beian\.mps\.gov\.cn\/#\/query\/webSearch\?code=33019202003453"[^>]*target="_blank"[^>]*rel="noopener noreferrer"><img src="([^"]+)"[^>]*>浙公网安备33019202003453号<\/a>/)
    assert.equal(police?.[1], `${base}gongan.png`, page)
    assert.ok(!footer.includes('1328781988'))
    assert.ok(footer.includes('软件与插件分别维护'))
    if (page === 'index.html') {
      const actions = html.match(/<div class="hero-actions">[\s\S]*?<\/div>/)?.[0]
      assert.match(actions, /<button\b[^>]*type="button"[^>]*aria-controls="qq-feedback"[^>]*>QQ 群反馈 <span aria-hidden="true">↓<\/span><\/button>/)
    }
  }
})

test('the full-width wall stays faint behind the hero copy and clear on the right', () => {
  const css = read('docs/.vitepress/theme/opening.css')
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const release = JSON.parse(read('docs/data/software-release.json'))
  const intro = home.slice(home.indexOf('id="home-intro"'), home.indexOf('id="layouts"'))
  assert.equal((home.match(/class="splash"/g) || []).length, 1)
  assert.ok(intro.includes('class="splash"') && intro.includes('id="hero-title"'))
  assert.ok(intro.includes('href="' + (release.mirror || release.download) + '"'))
  assert.ok(!home.includes('href="#qq-feedback"'))
  for (const target of ['layouts', 'viewing', 'plugins']) {
    assert.ok(intro.includes('href="#' + target + '"') && home.includes('id="' + target + '"'))
  }
  assert.ok(!intro.includes('href="#recordings"'))
  assert.match(css, /\.hero-body\s*\{[^}]*grid-area: 1 \/ 1/)
  const wall = css.match(/\.hero \.splash\s*\{([^}]+)\}/)[1]
  assert.ok(wall.includes('grid-area: 1 / 1 / 2 / -1'))
  assert.match(wall, /linear-gradient\(to right, #000[1-4], #000[1-4] \d+%, #000[1-4] var\(--copy-edge\), #000 \d+%\)/)
  const mobile = css.split('@media (max-width: 840px)')[1]
  assert.match(mobile, /\.hero \.splash\s*\{[^}]*grid-area: 1 \/ 1;[^}]*mask-image: linear-gradient\(to bottom,[^)]+transparent\)/)
  assert.match(mobile, /\.hero-body\s*\{[^}]*grid-area: 2 \/ 1/)
})

test('homepage uses the approved product name and viewing copy', () => {
  const source = read('docs/.vitepress/theme/HomePage.vue')
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  for (const text of ['DD 监控室 <span>CE</span>', '横屏、竖屏，按你的方式观看。', '准备好你的下一场观看']) {
    assert.ok(source.includes(text))
    assert.ok(home.includes(text))
  }
  assert.ok(!source.includes('下载 Windows 便携版，完整解压后即可开始。'))
})

// Execute the component's actual setup with browser/lifecycle boundaries mocked.
function mountShowcase({ reduced = false, intersection = true, delay = 0 } = {}) {
  let preferenceChanged
  const media = { matches: reduced, addEventListener(event, callback) { preferenceChanged = callback }, removeEventListener() {} }
  const animations = []
  const classes = new Set()
  const active = []
  const target = { dataset: { revealDelay: String(delay) }, animate: (...args) => {
    animations.push(args)
    const animation = { cancelled: false, cancel() { this.cancelled = true } }
    active.push(animation)
    return animation
  }, classList: {
    add: name => classes.add(name), remove: name => classes.delete(name)
  } }
  const observed = new Set()
  let notify, mount, unmount, observerOptions, disconnected = false
  class Observer {
    constructor(callback, options) { notify = callback; observerOptions = options }
    observe(element) { observed.add(element) }
    unobserve(element) { observed.delete(element) }
    disconnect() { disconnected = true }
  }
  const script = read('docs/.vitepress/theme/HomePage.vue').split('<script setup>')[1]
    .split('</script>')[0].replace(/^import .*$/gm, '')
  runInNewContext(script, {
    plugins,
    release: JSON.parse(read('docs/data/software-release.json')),
    ref: value => ({ value: value === null ? { querySelectorAll: () => [target] } : value }),
    onMounted: callback => { mount = callback },
    onUnmounted: callback => { unmount = callback },
    window: { matchMedia: () => media, ...(intersection ? { IntersectionObserver: Observer } : {}) },
    IntersectionObserver: Observer
  })
  mount()
  return { media, animations, active, observed, classes, unmount, observerOptions,
    preferenceChanged: () => preferenceChanged?.(),
    outside: () => notify?.([{ target, isIntersecting: false }]),
    visible: () => notify?.([{ target, isIntersecting: true }]),
    get disconnected() { return disconnected }
  }
}

test('reduced motion and unsupported browsers leave the static showcase usable', () => {
  for (const options of [{ reduced: true }, { intersection: false }]) {
    const page = mountShowcase(options)
    assert.equal(page.observed.size, 0)
    assert.equal(page.animations.length, 0)
    page.unmount()
  }
})

test('scroll entrance releases its observer and respects a changed motion preference', () => {
  const page = mountShowcase()
  assert.equal(page.observed.size, 1)
  assert.ok(page.classes.has('reveal-pending'), 'content waits until it enters the viewing area')
  page.visible()
  assert.equal(page.classes.size, 0)
  assert.equal(page.animations.length, 1)
  assert.equal(page.observed.size, 0)
  assert.equal(page.animations[0][0].at(-1).opacity, 1)
  page.unmount()
  assert.ok(page.disconnected)
  const changed = mountShowcase()
  changed.media.matches = true
  changed.visible()
  assert.equal(changed.animations.length, 0)
  assert.equal(changed.observed.size, 0)
  changed.unmount()
})
test('scroll entrances wait for visibility, stagger without flashing and cancel active motion', () => {
  const page = mountShowcase({ delay: 120 })
  page.outside()
  assert.equal(page.animations.length, 0)
  assert.equal(page.observerOptions.threshold, 0, 'tall previews reveal from their leading edge')
  assert.equal(page.observerOptions.rootMargin, '0px 0px -80px 0px')
  page.visible()
  assert.equal(page.animations[0][1].delay, 120)
  assert.equal(page.animations[0][1].fill, 'backwards', 'staggered content stays hidden during the delay')
  page.media.matches = true
  page.preferenceChanged()
  assert.ok(page.active[0].cancelled)
  page.unmount()
  const pending = mountShowcase()
  pending.media.matches = true
  pending.preferenceChanged()
  assert.equal(pending.classes.size, 0, 'unseen content becomes readable when motion is reduced')
  assert.ok(pending.disconnected)
  pending.unmount()
  const leaving = mountShowcase()
  leaving.visible()
  leaving.unmount()
  assert.ok(leaving.active[0].cancelled)
})

test('shared theme and scroll entrances cover the page beyond the facts row', () => {
  const css = read('docs/.vitepress/theme/style.css')
  for (const token of ['--vp-c-bg: #f8fbff', '--vp-c-bg: #101217', '--vp-c-brand-1: #095fbb', '--vp-c-brand-1: #62ccff', '--button-primary-bg: #51c9ff', '--button-radius: 999px']) assert.ok(css.includes(token), token)
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  for (const className of ['hero-copy', 'hero-intro', 'demo-selector', 'demo-preview', 'plugin-demo-heading', 'match-capture', 'match-step-tabs', 'bottom-actions']) {
    assert.ok(home.match(/<[^>]+>/g).some(tag => tag.includes('data-reveal') && new RegExp('class="' + className + '(?: [^"]*)?"').test(tag)), className + ' has its own scroll entrance')
  }
  const timeline = read('docs/.vitepress/theme/MatchSyncDemo.vue')
  assert.ok(timeline.includes('var(--vp-c-brand-1)'))
  assert.ok(!timeline.includes('#9881ff'))
})

test('the header fades into the desktop hero only at the top and respects reduced transparency', () => {
  const dock = read('docs/.vitepress/theme/dock.css')
  assert.match(dock, /\.VPNav \.VPNavBar\s*\{[^}]*--dock-bg: #fff;[^}]*--dock-fade: linear-gradient\(#fff/)
  assert.match(dock, /\.dark \.VPNav \.VPNavBar\s*\{[^}]*--dock-bg: #0d192b;[^}]*--dock-fade: linear-gradient\(#061327/)
  assert.match(dock, /\.VPNavBar::before\s*\{[^}]*background: var\(--dock-bg\);[^}]*pointer-events: none/)
  assert.match(dock, /@media \(min-width: 960px\) and \(not \(prefers-reduced-transparency: reduce\)\)\s*\{\s*\.Layout:has\(#home-intro\) \.VPNavBar\.top::before\s*\{[^}]*var\(--dock-fade\)/)
  assert.match(dock, /\.dock-item\[aria-current="page"\][^}]+var\(--dock-accent\)/)
  assert.match(dock, /\.dock-item\[data-download\]\s*\{[^}]*order: 1;/)
  const mobile = dock.split('@media (max-width: 959px)')[1]
  assert.match(mobile, /\.dock-nav\s*\{[^}]*display: flex/)
  assert.match(mobile, /\.dock-item\[data-download\]\s*\{[^}]*order: 0;/)
  assert.doesNotMatch(dock, /\.dock-label[^}]*display: none/)
})

test('plugin filters and cards use shared theme colours and radii', () => {
  const css = read('docs/.vitepress/theme/style.css')
  assert.match(css, /\.filters button\[aria-pressed=true\][^}]+var\(--selected-surface\)/)
  for (const selector of ['.home-plugin-card {', '.plugin-card, .plugin-info {']) {
    assert.ok(css.split(selector)[1].split('}')[0].includes('var(--card-radius)'))
  }
})

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
}

test('the light theme limits pink to the navigation and release dots', () => {
  const css = read('docs/.vitepress/theme/style.css')
  const dock = read('docs/.vitepress/theme/dock.css')
  const hero = read('docs/.vitepress/theme/opening.css')
  const gallery = read('docs/.vitepress/theme/ScreenshotShowcase.vue')
  assert.match(css, /--accent-dot: #f45391;/)
  assert.match(dock, /--dock-marker: var\(--accent-dot\);/)
  assert.match(hero, /\.release-badge i\s*\{[^}]*background: var\(--accent-dot\)/)
  const styles = [css, dock, hero, gallery].join('\n')
  assert.equal(styles.match(/var\(--accent-dot\)/g).length, 2)
  assert.doesNotMatch(styles, /--accent-(ink|soft)|#ffdaeb|#ff8fbe|#ffe8f2|#f99ac1/)
  assert.match(hero, /\.hero h1 span\s*\{[^}]*var\(--vp-c-brand-1\)/)
  assert.match(gallery, /\.gallery h2 span\s*\{[^}]*var\(--vp-c-brand-1\)/)
  assert.doesNotMatch(hero, /\[aria-controls="qq-feedback"\]/, 'feedback uses the standard secondary button')
})

test('blue actions and text stay readable on light surfaces', () => {
  const light = read('docs/.vitepress/theme/style.css').split('.dark {')[0]
  const token = name => light.match(new RegExp('--' + name + ': (#[a-f0-9]{6});'))[1]
  assert.match(light, /--selected-text: var\(--vp-c-brand-1\)/)
  assert.equal(token('primary-text'), '#ffffff')
  for (const [ink, surface] of [
    ['vp-c-text-1', 'vp-c-bg'], ['vp-c-text-2', 'vp-c-bg'], ['vp-c-text-3', 'vp-c-bg'],
    ['vp-c-brand-1', 'vp-c-bg-alt'], ['primary-text', 'button-primary-bg'],
    ['primary-text', 'button-primary-hover'], ['vp-c-brand-1', 'selected-surface']
  ]) {
    const a = luminance(token(ink))
    const b = luminance(token(surface))
    assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5, ink + ' on ' + surface)
  }
})

test('dark surfaces separate content from the page and software imagery stays at full opacity', () => {
  const css = read('docs/.vitepress/theme/style.css')
  const dark = css.split('.dark {')[1].split('}')[0]
  const token = name => dark.match(new RegExp('--' + name + ': ([^;]+);'))[1]
  const page = luminance(token('vp-c-bg'))
  const panel = luminance(token('vp-c-bg-soft'))
  assert.ok(page < .01, 'the page keeps a near-black background')
  assert.ok((panel + .05) / (page + .05) > 1.15, 'panels remain distinct from the page')
  assert.equal(token('vp-c-divider'), 'rgba(255, 255, 255, .14)')
  const imageRule = read('docs/.vitepress/theme/MatchSyncDemo.vue').match(/\.sync-software \{([^}]+)\}/)[1]
  assert.ok(!/opacity\s*:|filter\s*:/.test(imageRule), 'the real software screenshot is not dimmed or desaturated')
})

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(item => {
  const path = resolve(dir, item.name)
  return item.isDirectory() ? walk(path) : [path]
})

test('catalog identities and published versions are explicit without a plugin source checkout', () => {
  assert.ok(plugins.length >= 4)
  assert.equal(new Set(plugins.map(p => p.id)).size, plugins.length)
  assert.ok(plugins.some(p => p.id === 'bili_watchlater'))
  for (const p of plugins) {
    // Published artifacts can be newer than this checkout (e.g. match_sync).
    assert.match(p.version, /^\d+\.\d+(?:\.\d+)?$/)
    assert.match(p.minAppVersion, /^\d+\.\d+(?:\.\d+)?$/)
    assert.ok(existsSync(resolve(root, `docs/plugins/${p.id}.md`)))
    assert.equal(p.icons.length, p.platforms.length)
    for (const icon of p.icons) assert.ok(existsSync(resolve(root, `docs/public/platforms/${icon}`)))
  }
})

test('downloads pin separate releases, correct package names and SHA256 fingerprints', () => {
  for (const p of plugins) {
    const url = new URL(p.download)
    assert.equal(url.origin, 'https://github.com')
    assert.ok(url.pathname.startsWith('/Lanpropro/DD_Monitor_Plugins/releases/download/'))
    const name = url.pathname.split('/').at(-1)
    const manualBundle = p.id === 'global_live' && p.version === '1.2'
      && url.pathname.endsWith('/global-live-v1.2/global_live-1.2-legacy.zip')
    assert.ok(manualBundle || name === `${p.id}-${p.version}.zip`)
    assert.ok(!url.pathname.includes('/latest/'))
    assert.match(p.sha256, /^[a-f0-9]{64}$/)
  }
})

test('built pages preserve compatibility boundaries and real downloads', () => {
  for (const page of ['index.html', 'software.html', 'download.html', 'guide.html', 'plugins/index.html', 'plugins/domestic_live.html', 'plugins/global_live.html', 'plugins/match_sync.html']) {
    assert.ok(existsSync(resolve(dist, page)), `missing page: ${page}; run npm run docs:build first`)
  }
  const download = readFileSync(resolve(dist, 'download.html'), 'utf8')
  const release = JSON.parse(read('docs/data/software-release.json'))
  assert.ok(download.includes(release.download))
  assert.ok(download.includes(release.release))
  assert.match(release.tag, /^v\d+\.\d+(?:\.\d+)?(?:-hotfix\.\d+)?$/)
  assert.equal(release.packageName, 'DDMonitorSetup.exe')
  assert.ok(release.download.endsWith('/DDMonitorSetup.exe'))
  assert.ok(!download.includes('下载 v0.5 便携版'))
  assert.ok(!/href="[^"]*DDMonitorCE-[^"]*-exe\.zip"/.test(download))
  assert.ok(download.includes(release.publishedOn))
  const software = readFileSync(resolve(dist, 'software.html'), 'utf8')
  assert.ok(software.includes(release.tag))
  assert.ok(software.includes(release.release))
  assert.ok(download.includes(release.sha256))
  for (const module of release.legacyPackage.packageInspection.missing_modules) assert.ok(download.includes(module))
  const catalog = readFileSync(resolve(dist, 'plugins/index.html'), 'utf8')
  for (const p of displayPlugins) assert.ok(catalog.includes(p.platformPlugins ? `${base}plugins/${p.id}#下载选择` : p.download))
  assert.ok(catalog.includes('Source code ZIP'))
})

test('the replacement screenshots are compact WebP images rather than renamed PNGs', () => {
  for (const name of ['landscape', 'danmaku', 'portrait']) {
    const screenshot = readFileSync(resolve(root, `docs/public/screenshots/${name}.webp`))
    assert.equal(screenshot.toString('ascii', 0, 4), 'RIFF')
    assert.equal(screenshot.toString('ascii', 8, 12), 'WEBP')
    assert.ok(screenshot.length < 1024 * 1024, `${name} must stay below 1 MiB`)
  }
})

test('website screenshot derivatives remove only the native title bar', () => {
  for (const [name,width,height] of [['landscape',1920,1064],['danmaku',1920,1064],['portrait',1080,1702]]) {
    const bytes = readFileSync(resolve(root, `docs/public/screenshots/${name}.webp`))
    const frame = bytes.indexOf(Buffer.from([0x9d,0x01,0x2a]))
    assert.ok(frame > 0, 'a WebP VP8 frame header is present')
    assert.equal(bytes.readUInt16LE(frame + 3) & 0x3fff,width)
    assert.equal(bytes.readUInt16LE(frame + 5) & 0x3fff,height)
  }
  assert.ok(!read('docs/.vitepress/theme/FeatureDemo.vue').includes('mini-titlebar'))
})

test('homepage exposes software and every plugin download before JavaScript runs', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.ok(home.includes(`href="${base}download"`))
  assert.ok(home.includes('id="plugins"'))
  assert.ok(home.includes('screenshots/landscape.webp'))
  assert.ok(!home.includes('查看完整截图'), 'the presentation should not show a redundant screenshot link')
  assert.ok(!home.includes('gallery-playback'), 'the screenshot must not have an overlaid playback button')
  for (const label of ['横屏观看', '弹幕布局', '竖屏布局']) assert.ok(home.includes(label))
  const release = JSON.parse(read('docs/data/software-release.json'))
  assert.ok(home.includes(release.download))
  assert.ok(home.includes(`${release.tag} 正式版`))
  for (const plugin of displayPlugins) {
    assert.ok(home.includes(plugin.platformPlugins ? `${base}plugins/${plugin.id}#下载选择` : plugin.download), `missing homepage download: ${plugin.id}`)
    assert.ok(home.includes(plugin.name), `missing homepage plugin: ${plugin.id}`)
    assert.ok(home.includes(`${base}plugins/${plugin.id}`))
  }
})

test('Dock navigation renders all destinations and exactly one current page on every route', () => {
  const routes = ['index', 'software', 'download', 'guide', 'plugins/index', 'plugins/domestic_live', 'plugins/global_live', 'plugins/match_sync']
  for (const route of routes) {
    const html = readFileSync(resolve(dist, route + '.html'), 'utf8')
    const dock = html.match(/<nav\b[^>]*class="dock-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0]
    assert.ok(dock, `missing Dock: ${route}`)
    const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0]
    assert.ok(header?.includes(dock), `Dock must be inside the top header: ${route}`)
    assert.equal((dock.match(/class="dock-label"/g) || []).length, 5, 'all destinations have text labels')
    assert.equal((dock.match(/<svg\b/g) || []).length, 1, 'only the download action keeps an icon')
    const downloads = (dock.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || []).filter(link => link.includes('data-download'))
    assert.equal(downloads.length, 1, route)
    assert.ok(downloads[0].includes('href="' + base + 'download"'), route)
    assert.match(downloads[0], /<svg\b[^>]*aria-hidden="true"[\s\S]*?<span class="dock-label">下载<\/span>/)
    for (const control of ['VPNavBarSearch', 'VPNavBarAppearance', 'VPNavBarSocialLinks']) assert.ok(header.includes(control), control)
    const links = dock.match(/<a\b[^>]*class="dock-item"[^>]*>/g) || []
    assert.equal(links.length, 5, `every destination needs its own link: ${route}`)
    for (const link of links) assert.match(link, /aria-label="[^"]+"/, `dock link needs an accessible name: ${route}`)
    for (const target of ['', 'software', 'plugins/', 'download', 'guide']) assert.ok(dock.includes(`href="${base}${target}"`))
    assert.equal((dock.match(/aria-current="page"/g) || []).length, 1, route)
    const expected = route.startsWith('plugins/') ? 'plugins/' : route === 'index' ? '' : route
    assert.match(dock, new RegExp(`href="${base}${expected}"[^>]*aria-current="page"`), route)
  }
})

test('homepage keeps all recordings available in the draggable wall', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const wall = home.match(/<section class="splash"[^>]*>/)
  const wallContent = home.match(/<section class="splash"[\s\S]*?<\/section>/)?.[0]
  assert.ok(wall, 'missing opening wall')
  assert.match(wall[0], /aria-hidden="true"/, 'the decorative wall must stay out of the accessibility tree')
  const wallTiles = (home.match(/class="splash-tile"/g) || []).length
  assert.equal(wallTiles, 224, 'the wall repeats its 56 tiles twice per axis so it wraps without a seam')
  const splash = read('docs/.vitepress/theme/SplashWall.vue')
  assert.ok(!home.includes('splash-ring'), 'recordings must live in the wall rather than a separate overlay')
  for (let index = 1; index <= 56; index++) {
    const file = String(index).padStart(2, '0') + '.webp'
    assert.ok(existsSync(resolve(root, `docs/public/wall/${file}`)))
    assert.equal((wallContent.match(new RegExp(`data-source="${base}wall/${file}"`, 'g')) || []).length, 4, `${file} must appear in all four repeated wall quadrants`)
  }
  assert.equal((wallContent.match(/data-source="[^\"]*\/wall\/\d{2}\.webp"/g) || []).length, 224, 'only the supplied recordings replace placeholders')
  assert.ok(home.includes('拖动查看'), 'the opening screen must say it can be dragged')
})

test('the hero wall leaves vertical touch gestures to page scrolling', () => {
  const splash = read('docs/.vitepress/theme/SplashWall.vue')
  // 手机应能纵向滑过画面墙。
  assert.match(splash, /touch-action:\s*pan-y/, 'vertical swipes must scroll the page')
  assert.ok(!/touch-action:\s*none/.test(splash), 'the wall must not swallow touch scrolling')
  // 触摸拖动要等横向位移超过阈值才接管，否则纵向手势会被拖墙抢走。
  assert.match(splash, /pendingDrag/, 'touch drags need a pending state')
  assert.match(splash, /dx\s*<\s*dy/, 'a mostly vertical gesture must not become a wall drag')
})

test('the drag hint does not intercept the pointer, and only the grid moves', () => {
  const source = read('docs/.vitepress/theme/SplashWall.vue')
  assert.match(source, /\.splash-hint \{[^}]*pointer-events: none/)
  assert.doesNotMatch(source, /\.splash-wall \{[^}]*mask-image:/)
  assert.ok(source.includes('拖动查看直播墙'))
})

test('idle drift keeps the original compact orbit speed and amplitude', () => {
  const splash = read('docs/.vitepress/theme/SplashWall.vue')
  assert.match(splash, /driftX = Math\.sin\(now \/ 2600\) \* 62 \+ Math\.sin\(now \/ 7100\) \* 22/, 'horizontal drift must keep the original speed')
  assert.match(splash, /driftY = Math\.cos\(now \/ 3300\) \* 44 \+ Math\.cos\(now \/ 8300\) \* 16/, 'vertical drift must keep the original speed')
})

test('supplied recordings spiral outward from the center without overlapping tiles', () => {
  const splash = read('docs/.vitepress/theme/SplashWall.vue')
  const ring = splash.match(/const RING_OFFSETS = (\[[\s\S]*?\n\])/)?.[1]
  assert.ok(ring, 'missing the center-out tile order')
  assert.match(splash, /function buildImageTiles\(gridColumns\)/, 'recordings must be mapped onto the repeated wall')
  assert.match(splash, /for \(let quadrantRow = 0; quadrantRow < 2;/, 'the wall needs all four repeated quadrants')
  assert.match(splash, /centerShift = \{[\s\S]*?columns\.value \* 2[\s\S]*?rows \* 2/, 'the center tile needs a half-cell alignment')
  const offsets = [...ring.matchAll(/\[(-?\d+),\s*(-?\d+)\]/g)].map(match => `${match[1]},${match[2]}`)
  assert.deepEqual(offsets.slice(0, 9), ['0,0', '1,0', '1,1', '0,1', '-1,1', '-1,0', '-1,-1', '0,-1', '1,-1'],
    'tiles must follow numpad 5, 6, 3, 2, 1, 4, 7, 8, 9')
  assert.deepEqual(offsets.slice(9, 20), ['2,-1', '2,0', '2,1', '2,2', '1,2', '0,2', '-1,2', '-2,2', '-2,1', '-2,0', '-2,-1'],
    'recordings 18–20 must continue the existing spiral without moving recordings 01–17')
  assert.deepEqual(offsets.slice(20, 29), ['-2,-2', '-1,-2', '0,-2', '1,-2', '2,-2', '3,-2', '3,-1', '3,0', '3,1'],
    'recordings 21–29 must continue around the upper and right edges of the existing spiral')
  assert.deepEqual(offsets.slice(29, 52), ['3,2', '3,3', '2,3', '1,3', '0,3', '-1,3', '-2,3', '-3,3', '-3,2', '-3,1', '-3,0', '-3,-1', '-3,-2', '-3,-3', '-2,-3', '-1,-3', '0,-3', '1,-3', '2,-3', '3,-3', '3,4', '2,4', '1,4'],
    'recordings 30–52 must fill the outer edge and available bottom row without moving earlier recordings')
  assert.deepEqual(offsets.slice(52), ['0,4', '-1,4', '-2,4', '-3,4'], 'recordings 53–56 must continue along the remaining bottom row')
  assert.equal(offsets.length, 56, 'every supplied recording needs one position')
  assert.equal(new Set(offsets).size, offsets.length, 'tile positions must not overlap')
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.ok(!home.includes('class="splash-ring"'), 'the recordings must not be rendered as a separate centered layer')
  assert.match(home, /class="splash-tile"[^>]*>\s*<img[^>]+wall\/01\.webp/, 'the first recording must render inside a wall tile')
})

test('all fifty-six recordings survive desktop and mobile wall repetition without overwriting each other', () => {
  const script = read('docs/.vitepress/theme/SplashWall.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const { buildImageTiles, wrap } = runInNewContext(script + '\n;({ buildImageTiles, wrap })', {
    ref: value => ({ value }), reactive: value => value, withBase: value => value,
    onMounted() {}, onUnmounted() {}
  })
  assert.equal(wrap(501, 1000), -499, 'dragging across a period must wrap to the matching repeated wall')
  assert.equal(wrap(-501, 1000), 499)
  assert.equal(wrap(2501, 1000), -499, 'long drags must retain their phase across multiple periods')
  for (const columns of [14, 8]) {
    const tiles = buildImageTiles(columns)
    assert.equal(tiles.size, 224, `${columns} columns must retain all four copies of all fifty-six recordings`)
    for (let recording = 1; recording <= 56; recording++) {
      assert.equal([...tiles.values()].filter(value => value === recording).length, 4)
    }
    for (const tile of tiles.keys()) assert.ok(tile >= 1 && tile <= 224)
    const rowPeriod = 56 / (columns / 2)
    for (const [tile, recording] of tiles) {
      const row = Math.floor((tile - 1) / columns), column = (tile - 1) % columns
      assert.equal(tiles.get(row * columns + (column + columns / 2) % columns + 1), recording)
      assert.equal(tiles.get((row + rowPeriod) % (224 / columns) * columns + column + 1), recording)
    }
  }
})

test('the plugin catalog escapes the narrow documentation column', () => {
  const catalogPage = read('docs/plugins/index.md')
  assert.match(catalogPage, /layout:\s*page/, 'the catalog needs the full-width page layout')
  const css = read('docs/.vitepress/theme/style.css')
  assert.match(css, /\.catalog-page\s*\{[^}]*max-width:\s*\d+px/, 'the catalog needs its own width cap')
  // 文档三栏布局下的卡片只有 335px，图标、版本和按钮会挤在一起。
  const baseGrid = css.match(/(?:^|\n)\.plugin-grid\s*\{([^}]*)\}/)
  assert.ok(baseGrid, 'missing the shared plugin grid')
  assert.doesNotMatch(baseGrid[1], /repeat\(2/, 'the shared grid must not stay at the old two columns')
  assert.match(baseGrid[1], /repeat\(3/, 'wide screens fit three cards')
  assert.match(css, /@media \(max-width: 760px\)[^@]*\.catalog-page \.plugin-grid\s*\{[^}]*grid-template-columns:\s*1fr/,
    'narrow screens fall back to one column')
})

test('plugin details keep manual history separate from synchronized current releases', () => {
  for (const p of plugins) {
    const page = read(`docs/plugins/${p.id}.md`)
    if (platformGroups[p.id]) {
      assert.ok(page.includes(`<PlatformDownloads group="${p.id}" />`))
      continue
    }
    const history = page.split('## 更新记录')[1]
    if (p.autoCatalog) {
      assert.ok(page.includes(`<PluginInfo id="${p.id}" />`))
      continue
    }
    assert.ok(history, `missing changelog: ${p.id}`)
    assert.match(history, /\*\*\d+\.\d+/, `missing documented historical version: ${p.id}`)
    assert.ok(page.includes(`<PluginInfo id="${p.id}" />`), `missing synchronized release panel: ${p.id}`)
    const built = readFileSync(resolve(dist, `plugins/${p.id}.html`), 'utf8')
    assert.ok(built.includes(`下载 v${p.version} ZIP`), `missing current release download: ${p.id}`)
    assert.ok(built.includes(p.release), `missing current release notes: ${p.id}`)
  }
})

test('appearance miniature and editable controls remain usable before hydration', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.ok(home.includes('可操作缩略预览'))
  assert.ok(home.includes('aria-label="软件外观缩略预览"'))
  assert.ok(home.includes('class="mini-sidebar"'))
  assert.equal((home.match(/class="[^"]*\bmini-tile\b[^"]*"/g) || []).length, 6)
  assert.ok(!home.includes('aria-label="主画面比例"'))
  assert.ok(home.includes('role="separator"'))
  assert.ok(home.includes('aria-label="主画面宽度"'))
  assert.ok(!home.includes('比例支持拖动'))
  assert.ok(home.includes('aria-label="布局预设页面"'))
  const miniature = home.match(/<div class="software-miniature[\s\S]*?<p class="demo-status"/)?.[0]
  assert.ok(miniature?.includes('id="mini-layout-presets"'), 'the preset page belongs inside the software preview')
  assert.ok(!home.includes('<details id="mini-layout-presets"'))
  for (const label of ['摆放直播', '调整比例', '控制声音', '观看体验演示进度']) assert.ok(home.includes(label))
  assert.ok(home.includes('aria-controls="mini-layout-presets"'))
  assert.ok(home.includes(`aria-label="选择${mountMiniature().state.cards[0].name}"`))
  assert.ok(!home.includes('观看组合'))
  assert.ok(home.includes('id="plugin-demo"'))
  for (const plugin of plugins) {
    assert.ok(plugin.featureDetails.length > 0)
  }
  for (const chapter of ['选择主画面','偏移微调','混合声音','合并弹幕']) assert.ok(home.includes(chapter))
})

test('every generated internal link, anchor and local asset resolves under the Pages base', () => {
  for (const path of walk(dist).filter(p => p.endsWith('.html'))) {
    const html = readFileSync(path, 'utf8')
    for (const [, attr, value] of html.matchAll(/\b(href|src)="([^"]+)"/g)) {
      const url = value.replaceAll('&amp;', '&')
      if (/^(https?:|data:|mailto:|tel:)/.test(url) || !url) continue
      assert.ok(!url.startsWith('/') || url.startsWith(base), `${relative(dist, path)}: wrong base ${url}`)
      const [pathname, fragment] = url.split('#')
      const withoutQuery = decodeURIComponent(pathname.split('?')[0])
      let target = !withoutQuery ? path : withoutQuery.startsWith(base)
        ? resolve(dist, withoutQuery.slice(base.length))
        : resolve(dirname(path), withoutQuery)
      if (withoutQuery.endsWith('/')) target = resolve(target, 'index.html')
      else if (!existsSync(target) && !target.endsWith('.html')) target += '.html'
      assert.ok(existsSync(target), `${relative(dist, path)}: missing ${attr} ${url}`)
      if (fragment && target.endsWith('.html')) {
        const targetHtml = readFileSync(target, 'utf8')
        assert.ok(targetHtml.includes(`id="${decodeURIComponent(fragment)}"`), `${relative(dist, path)}: missing anchor ${url}`)
      }
    }
  }
})

function mountGallery({ reduced = false, intersection = true } = {}) {
  const timers = new Map(), listeners = new Map()
  let mount, unmount, notify, mediaChange, next = 0, disconnected = false
  const media = {
    matches: reduced,
    addEventListener(name, fn) { mediaChange = fn },
    removeEventListener(name, fn) { if (mediaChange === fn) mediaChange = undefined }
  }
  const doc = { hidden: false, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  class Observer {
    constructor(callback) { notify = callback }
    observe() {}
    disconnect() { disconnected = true }
  }
  const script = read('docs/.vitepress/theme/ScreenshotShowcase.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const state = runInNewContext(script + '\n;({ shots, active, previous, selectShot, position, openShot, viewer, hover, focus, schedule })', {
    defineExpose() {},
    ref: value => ({ value }),
    onMounted: fn => { mount = fn }, onUnmounted: fn => { unmount = fn },
    window: { matchMedia: () => media, ...(intersection ? { IntersectionObserver: Observer } : {}) },
    document: doc, IntersectionObserver: Observer,
    setTimeout: fn => { timers.set(++next, fn); return next }, clearTimeout: id => timers.delete(id)
  })
  state.viewer.value = { open: false, showModal() { this.open = true } }
  mount()
  return { state, doc, timers, listeners, unmount,
    visible(ratio) { notify?.([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]) },
    setManual(value) { media.matches = value; mediaChange?.() },
    tick() { const fn = timers.values().next().value; assert.ok(fn); timers.clear(); fn() },
    get disconnected() { return disconnected && !mediaChange }
  }
}

test('gallery rotates only in view and pauses independently for pointer, focus and hidden pages', () => {
  const gallery = mountGallery()
  const { state, timers, doc, listeners } = gallery
  gallery.visible(.3)
  assert.equal(timers.size, 0)
  gallery.visible(1)
  for (const expected of [1, 2, 0]) { gallery.tick(); assert.equal(state.active.value, expected) }
  state.hover(true)
  assert.equal(timers.size, 0)
  state.focus(true)
  state.hover(false)
  assert.equal(timers.size, 0)
  state.focus(false)
  assert.equal(timers.size, 1)
  doc.hidden = true
  listeners.get('visibilitychange')()
  assert.equal(timers.size, 0)
  doc.hidden = false
  listeners.get('visibilitychange')()
  assert.equal(timers.size, 1)
  gallery.visible(0)
  assert.equal(timers.size, 0)
  gallery.visible(.5)
  assert.equal(timers.size, 1)
  gallery.unmount()
  assert.equal(timers.size, 0)
  assert.equal(listeners.size, 0)
  assert.ok(gallery.disconnected)
})

test('gallery side selection, wraparound and portrait positioning use the same active shot', () => {
  const gallery = mountGallery()
  const { state } = gallery
  const positions = () => [0, 1, 2].map(state.position)
  assert.deepEqual(positions(), ['center', 'right', 'left'])
  state.selectShot(-1)
  assert.equal(state.previous.value, 0)
  assert.deepEqual(positions(), ['right', 'left', 'center'])
  assert.equal(state.shots[state.active.value].file, 'portrait.webp')
  state.selectShot(3)
  assert.equal(state.active.value, 0)
  state.selectShot(0)
  assert.equal(state.previous.value, 2, 'clicking the current tab leaves the outgoing panel in place')
  state.openShot(1)
  assert.equal(state.previous.value, 0)
  assert.equal(state.viewer.value.open, false)
  assert.deepEqual(positions(), ['left', 'center', 'right'])
  gallery.unmount()
})

test('opening the active portrait pauses rotation until its dialog closes', () => {
  const gallery = mountGallery()
  const { state, timers } = gallery
  gallery.visible(1)
  state.selectShot(2)
  state.openShot(2)
  assert.ok(state.viewer.value.open)
  assert.equal(timers.size, 0)
  gallery.visible(1)
  assert.equal(timers.size, 0)
  state.viewer.value.open = false
  state.schedule()
  assert.equal(timers.size, 1)
  gallery.unmount()
})

test('gallery ships each real aspect ratio, including the vertical side panel and full image', () => {
  const home = read('docs/.vitepress/dist/index.html')
  const gallery = home.slice(home.indexOf('id="layouts"'), home.indexOf('class="facts"'))
  assert.ok(gallery.includes('id="gallery-title"') && gallery.includes('class="gallery-tabs"'))
  assert.ok(gallery.indexOf('class="gallery-tabs"') < gallery.indexOf('class="gallery-reel"'))
  assert.ok(!gallery.includes(' inert'))
  const images = gallery.match(/<img class="software-shot"[^>]*>/g)
  assert.equal(images.length, 3)
  for (const [i, name] of ['landscape', 'danmaku', 'portrait'].entries()) {
    assert.ok(images[i].includes(base + 'screenshots/' + name + '.webp'))
    const bytes = readFileSync(resolve(root, 'docs/public/screenshots/' + name + '.webp'))
    const header = bytes.indexOf(Buffer.from([0x9d,0x01,0x2a]))
    const width = bytes.readUInt16LE(header + 3) & 0x3fff
    const height = bytes.readUInt16LE(header + 5) & 0x3fff
    assert.ok(images[i].includes('width="' + width + '"') && images[i].includes('height="' + height + '"'))
  }
  const source = read('docs/.vitepress/theme/ScreenshotShowcase.vue')
  assert.ok(source.includes("'--ratio': shot.width / shot.height"))
  assert.match(source, /\.software-shot \{[^}]*height: auto;[^}]*object-fit: contain/)
  assert.match(source, /dialog img \{[^}]*object-fit: contain/)
  assert.ok(!source.includes('object-fit: cover'))
  assert.ok(home.indexOf('class="facts"') < home.indexOf('id="viewing"'))
})

test('narrow screens, reduced motion and missing observation keep manual navigation available', () => {
  for (const options of [{ reduced: true }, { intersection: false }]) {
    const gallery = mountGallery(options)
    gallery.visible(1)
    assert.equal(gallery.timers.size, 0)
    gallery.state.selectShot(2)
    assert.equal(gallery.state.active.value, 2)
    gallery.unmount()
  }
  const gallery = mountGallery()
  gallery.visible(1)
  gallery.setManual(true)
  assert.equal(gallery.timers.size, 0)
  gallery.setManual(false)
  assert.equal(gallery.timers.size, 1)
  gallery.unmount()
})

test('theme wipe originates at the button, supports rapid toggles and falls back without motion', async () => {
  const saved = Object.fromEntries(['window', 'document', 'innerWidth', 'innerHeight'].map(key => [key, globalThis[key]]))
  const wipes = [], bounces = []
  let reduced = false, skipped = 0
  const theme = { value: true }
  globalThis.innerWidth = 1000
  globalThis.innerHeight = 800
  globalThis.window = { matchMedia: () => ({ matches: reduced }) }
  globalThis.document = {
    documentElement: { animate: (...args) => wipes.push(args) },
    startViewTransition(update) {
      const updateCallbackDone = Promise.resolve().then(update)
      return { updateCallbackDone, ready: updateCallbackDone, finished: updateCallbackDone, skipTransition() { skipped++ } }
    }
  }
  const event = { currentTarget: { getBoundingClientRect: () => ({ left: 900, top: 20, width: 40, height: 22 }), animate: (...args) => { bounces.push(args); return { cancel() {} } } } }
  try {
    const toggle = createAppearanceToggle(theme, async () => {})
    await Promise.all([toggle(event), toggle(event), toggle(event)])
    assert.equal(theme.value, false, 'three clicks must apply three state changes')
    assert.ok(skipped > 0)
    assert.equal(bounces.length, 3)
    assert.match(wipes[0][0][0].clipPath, /0px at 920px 31px/)
    assert.equal(wipes[0][1].pseudoElement, '::view-transition-new(root)')
    reduced = true
    await toggle(event)
    assert.equal(theme.value, true)
    assert.equal(bounces.length, 3)
    assert.equal(wipes.length, 3)
    reduced = false
    delete document.startViewTransition
    await toggle(event)
    assert.equal(theme.value, false)
    assert.equal(wipes.length, 3)
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  }
})


function mountMiniature({ empty = true, reduced = false, observer = true } = {}) {
  let target = null, nullRefs = 0, backFocus = 0, mount, unmount, notify, preferenceChanged, next = 0, disconnected = false
  const frames = new Map(), listeners = new Map()
  const media = { matches: reduced, addEventListener(name, fn) { preferenceChanged = fn }, removeEventListener() {} }
  const doc = { hidden: false, elementFromPoint: () => ({ closest: () => target }), addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  const rect = { left: 200, top: 100, width: 600, height: 400 }
  const surface = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 520 }), querySelector: () => ({ getBoundingClientRect: () => rect }) }
  const followList = { clientHeight: 250, scrollTop: 0, children: Array.from({ length: 6 }, (_, i) => ({ offsetTop: i * 82, offsetHeight: 77 })) }
  const rootElement = { contains: element => element.inside, querySelector: selector => selector === '.mini-follow-list' ? followList : selector === '.software-miniature' ? surface : selector === '.mini-wall' ? { getBoundingClientRect: () => rect } : { focus() { backFocus++ } } }
  class Observer { constructor(fn) { notify = fn } observe() {} disconnect() { disconnected = true } }
  const script = read('docs/.vitepress/theme/FeatureDemo.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const state = runInNewContext(script + '\n;({ presets, preset, presetId, columns, cellStyle, slots, cards, selected, dragged, over, light, pickerOpen, selectCard, placeCard, clearSlot, changePreset, onCardDown, onCardMove, onCardUp, cancelCard, openPicker, closePicker, scenes, scene, manual, held, reduced, tourTime, tourFrame, sceneDuration, playbackTime, clock, seekTour, selectScene, replayTour, scrubTour, takeControl, togglePlayback, ratio, volumes, muted, setRatio, setVolume, toggleMute, resizeDown, resizeMove, resizeUp })', {
    computed: fn => ({ get value() { return fn() } }),
    nextTick: fn => fn(),
    ref: value => ({ value: value === null && nullRefs++ === 1 ? rootElement : value }),
    defineExpose() {},
    TOUR_CHAPTERS, TOUR_DURATION, viewingTourFrame, withBase: value => value,
    onMounted: fn => { mount = fn }, onUnmounted: fn => { unmount = fn },
    requestAnimationFrame: fn => { frames.set(++next, fn); return next }, cancelAnimationFrame: id => frames.delete(id),
    document: doc, window: { matchMedia: () => media, ...(observer ? { IntersectionObserver: Observer } : {}) }, IntersectionObserver: Observer
  })
  if (empty) state.slots.value = Array(16).fill(null)
  return { state, frames, doc, media, listeners, mount, unmount, followList,
    visible(value) { notify?.([{ isIntersecting: value }]) }, preferenceChanged() { preferenceChanged() },
    tick(now) { const [id, fn] = frames.entries().next().value; frames.delete(id); fn(now) },
    get disconnected() { return disconnected }, get backFocus() { return backFocus }, hit(index, inside = true) { target = index === null ? null : { dataset: { miniSlot: String(index) }, inside } } }
}

test('viewing controls follow the player without discarding manual changes on pause or drag', () => {
  const page = mountMiniature({ empty: false }), s = page.state
  page.mount(); page.visible(true)
  page.tick(100); page.tick(150)
  s.togglePlayback()
  assert.equal(s.held.value, true)
  assert.equal(page.frames.size, 0)
  s.togglePlayback()
  assert.equal(s.tourTime.value, 50)
  assert.equal(page.frames.size, 1)
  s.scrubTour({ target: { value: 27800 } })
  s.togglePlayback()
  assert.equal(s.playbackTime.value, 27800)
  assert.equal(page.frames.size, 1)
  s.takeControl()
  s.setRatio(74); s.setVolume(1, 18)
  assert.equal(s.scene.value, 'sound')
  assert.equal(s.ratio.value, 74)
  assert.equal(s.playbackTime.value, 40000)
  s.selectCard('c'); s.placeCard(0)
  assert.equal(s.scene.value, 'layout')
  assert.equal(s.volumes.value[1], 18)
  assert.equal(s.slots.value[0].id, 'c')
  assert.equal(page.frames.size, 0)
  for (const resume of [() => s.selectScene('ratio'), s.replayTour, () => s.scrubTour({ target: { value: 41000 } })]) {
    s.takeControl(); s.selectCard('b')
    resume()
    assert.equal(s.selected.value, null)
    assert.equal(s.manual.value, false)
  }
  page.unmount()
  const quiet = mountMiniature({ reduced: true })
  quiet.mount(); quiet.visible(true); quiet.state.togglePlayback()
  assert.equal(quiet.frames.size, 0)
  quiet.unmount()
})

test('the tour crosses chapters without resetting unchanged tiles and replays from a clean state', () => {
  const page = mountMiniature({ empty: false }), s = page.state
  page.mount(); page.visible(true)
  s.scrubTour({ target: { value: 21900 } })
  s.togglePlayback()
  const before = s.slots.value
  page.tick(100); page.tick(150)
  assert.equal(s.slots.value, before)
  page.tick(200)
  assert.equal(s.scene.value, 'ratio')
  assert.equal(s.playbackTime.value, 22000)
  s.takeControl(); s.clearSlot(3); s.setVolume(4, 8); s.toggleMute(5)
  s.replayTour()
  assert.equal(s.scene.value, 'sound')
  assert.equal(s.playbackTime.value, 40000)
  assert.equal(s.slots.value[3].id, 'd')
  assert.equal(s.volumes.value[4], 40)
  assert.equal(s.muted.value[5], false)
  page.unmount()
})

test('hero links choose the matching demo and motion leaves the actual miniature mounted', () => {
  const home = read('docs/.vitepress/theme/HomePage.vue')
  const demo = read('docs/.vitepress/theme/FeatureDemo.vue')
  assert.match(home, /href="#layouts" @click="gallery.selectShot\(1\)".*实时弹幕/)
  assert.match(home, /href="#viewing" @click="viewing.selectScene\('sound'\)".*独立音量/)
  assert.match(demo, /class="demo-scenes".*'--step': sceneIndex/)
  assert.match(demo, /class="demo-scene" :aria-pressed="scene === item.id"/)
  assert.match(demo, /@click.capture="takeControl" @input.capture="takeControl"/)
  assert.match(home, /class="plugin-demo-heading"[^>]*data-reveal.*:key="previewPlugin"/)
  assert.match(home, /v-else :key="previewPlugin" class="plugin-card"/)
  assert.doesNotMatch(demo, /<div[^>]*class="software-miniature"[^>]*:key/)
  assert.match(demo, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*?\.demo-scenes::before \{ transition: transform/)
})

test('the virtual pointer and the demonstrated layout, ratio and sound share the same seekable clock', () => {
  const page = mountMiniature({ empty: false }), s = page.state
  assert.equal(s.slots.value.filter(Boolean).length, 6, 'real thumbnails are visible before hydration')
  assert.equal(new Set(s.slots.value.filter(Boolean).map(card => card.image)).size, 6)
  s.seekTour(1800); assert.equal(s.pickerOpen.value, true)
  for (let i = 0; i < 6; i++) {
    const pickup = 4200 + i * 2400, id = String.fromCharCode(97 + i)
    s.seekTour(pickup + 700)
    assert.equal(s.presetId.value, 'corner'); assert.equal(s.preset.value.cells.length, 6)
    assert.equal(s.tourFrame.value.ghost, id); assert.equal(s.slots.value.filter(Boolean).length, i)
    assert.equal(s.tourFrame.value.to, `slot-${i}`)
    assert.equal(s.tourFrame.value.followIndex, i); assert.equal(s.tourFrame.value.followProgress, 1)
    s.seekTour(pickup + 1400)
    assert.equal(s.slots.value[i].id, id); assert.equal(s.tourFrame.value.ghost, null)
  }
  assert.deepEqual(Array.from(s.slots.value.slice(0, 6), card => card.id), ['a', 'b', 'c', 'd', 'e', 'f'])
  assert.equal(page.followList.scrollTop, 237, 'the sixth full-height card is scrolled into view')
  s.seekTour(15700); assert.equal(page.followList.scrollTop, 196, 'scrolling follows the seekable clock')
  s.seekTour(1800); assert.equal(s.pickerOpen.value, true, 'seeking backward restores the picker and earlier state')
  assert.equal(page.followList.scrollTop, 0, 'rewinding restores the top of the follow list')
  s.selectScene('ratio'); s.seekTour(8100); assert.equal(s.ratio.value, 78)
  s.seekTour(15000); assert.equal(s.ratio.value, 55)
  s.selectScene('sound'); s.seekTour(13500); assert.equal(s.volumes.value[0], 15); assert.equal(s.volumes.value[1], 40)
  assert.equal(s.muted.value[1], true); assert.equal(s.muted.value[0], false)
  s.seekTour(0); assert.equal(s.muted.value[1], false); assert.equal(s.volumes.value[0], 40)
})

test('the viewing chapter timeline seeks continuously through all three slower demonstrations', () => {
  const s = mountMiniature().state
  assert.equal(TOUR_DURATION, 58000)
  assert.equal(s.clock(TOUR_DURATION), '0:58')
  assert.equal(viewingTourFrame('layout', 15700).followProgress, .5)
  assert.equal(viewingTourFrame('layout', 0).followIndex, 0)
  const source = read('docs/.vitepress/theme/FeatureDemo.vue')
  assert.ok(source.includes('overflow-y: auto'))
  assert.ok(source.includes('flex: 0 0 clamp(68px, 7vw, 96px)'))
  for (const [time, scene, local] of [[0, 'layout', 0], [21900, 'layout', 21900], [22000, 'ratio', 0], [32500, 'ratio', 10500], [40000, 'sound', 0], [58000, 'sound', 18000]]) {
    s.scrubTour({ target: { value: String(time) } })
    assert.equal(s.scene.value, scene); assert.equal(s.tourTime.value, local)
    assert.equal(s.playbackTime.value, time); assert.equal(s.held.value, true)
  }
  s.selectScene('ratio'); assert.equal(s.playbackTime.value, 22000)
  s.selectScene('layout'); assert.equal(s.playbackTime.value, 0)
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.ok(home.includes('aria-label="观看体验分段时间轴"'))
  assert.ok(home.includes('class="tour-playhead-clip"'))
  assert.equal((home.match(/class="tour-chapter"/g) || []).length, 3)
})

test('the viewing tour stops offscreen, in the background, on takeover and with reduced motion', () => {
  const page = mountMiniature(), s = page.state
  page.mount(); assert.equal(page.frames.size, 0)
  page.visible(true); page.tick(100); page.tick(116); assert.equal(s.tourTime.value, 16)
  s.scrubTour({ target: { value: '4900' } }); assert.equal(s.held.value, true); assert.equal(s.manual.value, false)
  assert.equal(s.tourFrame.value.ghost, 'a'); assert.equal(page.frames.size, 0, 'scrubbing freezes the virtual pointer along with the scene')
  page.visible(false); page.visible(true); assert.equal(page.frames.size, 0)
  s.replayTour(); assert.equal(s.held.value, false); assert.equal(page.frames.size, 1)
  s.seekTour(s.sceneDuration.value - 1); page.tick(200); page.tick(216); assert.equal(s.scene.value, 'ratio'); assert.equal(s.tourTime.value, 0)
  page.visible(false); assert.equal(page.frames.size, 0)
  page.visible(true); s.takeControl(); assert.equal(page.frames.size, 0)
  page.visible(false); page.visible(true); assert.equal(page.frames.size, 0, 'visibility must not overwrite manual work')
  s.selectScene('sound'); assert.equal(page.frames.size, 1)
  page.doc.hidden = true; page.listeners.get('visibilitychange')(); assert.equal(page.frames.size, 0)
  page.doc.hidden = false; page.listeners.get('visibilitychange')(); assert.equal(page.frames.size, 1)
  page.media.matches = true; page.preferenceChanged(); assert.equal(s.reduced.value, true); assert.equal(s.manual.value, true)
  assert.equal(page.frames.size, 0); assert.equal(s.tourFrame.value.muted, true)
  page.unmount(); assert.equal(page.disconnected, true); assert.equal(page.listeners.size, 0)
  const fallback = mountMiniature({ observer: false }); fallback.mount(); assert.equal(fallback.state.manual.value, true); assert.equal(fallback.frames.size, 0)
  const quiet = mountMiniature({ reduced: true }); quiet.mount(); quiet.visible(true)
  assert.equal(quiet.frames.size, 0); assert.equal(quiet.state.manual.value, true); assert.equal(quiet.state.slots.value.filter(Boolean).length, 6)
})

test('resizing the main preview preserves independent bottom regions and uncropped stream images', () => {
  const s = mountMiniature({ empty: false }).state
  const cells = s.preset.value.cells
  const before = cells.map((cell, i) => s.cellStyle(cell, i))
  s.setRatio(78)
  const after = cells.map((cell, i) => s.cellStyle(cell, i))
  assert.notEqual(before[0].width, after[0].width)
  assert.notEqual(before[1].width, after[1].width)
  for (let i = 3; i < 6; i++) assert.deepEqual(before[i], after[i], 'bottom widths are independent from the main divider')
  s.changePreset('2x2'); assert.equal(s.cellStyle(s.preset.value.cells[0], 0).gridArea, '1 / 1 / span 1 / span 1')
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.equal((home.match(/class="mini-stream-image"/g) || []).length, 6)
  for (const card of s.cards) assert.ok(home.includes(`/wall/${card.image}`))
  const source = read('docs/.vitepress/theme/FeatureDemo.vue')
  assert.match(source, /\.mini-stream-image \{[^}]*object-fit: contain/)
  assert.ok(!home.includes('class="mini-titlebar"')); assert.ok(home.includes('class="mini-live"'))
})

test('manual ratio and sound controls affect only their target and clamp to supported bounds', () => {
  const { state: s } = mountMiniature()
  const event = x => ({ clientX: x, pointerId: 1, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } })
  s.resizeDown(event(650)); assert.equal(s.ratio.value, 75); assert.equal(s.manual.value, true)
  s.resizeMove(event(2000)); assert.equal(s.ratio.value, 82)
  s.resizeUp(event(2000)); s.resizeMove(event(200)); assert.equal(s.ratio.value, 82)
  s.setRatio(0); assert.equal(s.ratio.value, 40)
  s.setVolume(0, 200); assert.equal(s.volumes.value[0], 100); assert.equal(s.volumes.value[1], 40)
  s.toggleMute(1); assert.equal(s.muted.value[1], true); assert.equal(s.muted.value[0], false)
})

test('all software presets apply, preserve assigned cards and reject hidden targets', () => {
  const { state: s } = mountMiniature()
  assert.equal(s.presets.length, 8)
  s.selectCard('a'); s.placeCard(0)
  assert.equal(s.slots.value[0].id, 'a')
  assert.equal(s.selected.value, null)
  for (const preset of s.presets) {
    s.pickerOpen.value = true
    s.changePreset(preset.id)
    assert.equal(s.pickerOpen.value, false)
    assert.equal(s.preset.value.id, preset.id)
    const occupied = new Set()
    for (const [row, col, rows, cols] of preset.cells) {
      assert.ok(row + rows <= preset.rows && col + cols <= preset.cols)
      for (let r = row; r < row + rows; r++) for (let c = col; c < col + cols; c++) {
        assert.ok(!occupied.has(`${r}:${c}`), 'preset cells cannot overlap')
        occupied.add(`${r}:${c}`)
      }
    }
    assert.equal(occupied.size, preset.rows * preset.cols)
    assert.equal(s.slots.value[0].id, 'a')
  }
  s.changePreset('1x1'); s.placeCard(5, 'b')
  assert.equal(s.slots.value[5], null)
  s.placeCard(0, 'b'); assert.equal(s.slots.value[0].id, 'b')
  s.clearSlot(0); assert.equal(s.slots.value[0], null)
  s.changePreset('unknown'); assert.equal(s.presetId.value, '1x1')
})

test('viewing and plugin demos restore the pre-fusion presentation without layout shortcuts', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const viewing = home.split('class="home-section viewing-section"')[1].split('id="plugins"')[0]
  assert.ok(viewing.indexOf('class="demo-selector"') < viewing.indexOf('class="demo-preview"'))
  assert.ok(!viewing.includes('layout-portrait'))
  assert.ok(!viewing.includes('layout-quick-tabs'))
  assert.ok(!viewing.includes('layout-options'))
  assert.ok(viewing.includes('aria-controls="mini-layout-presets"'))
  assert.ok(viewing.includes(`aria-label="选择${mountMiniature().state.cards[0].name}"`))
  assert.ok(home.includes('aria-label="二路演示进度"'))
  const css = read('docs/.vitepress/theme/style.css')
  assert.ok(!css.includes('max-width: 880px'))
  assert.ok(css.includes('.plugin-demo-panel { display:block;'))
})

test('follow cards support pointer dragging, tap placement, cancellation and outside drops', () => {
  const { state: s, hit } = mountMiniature()
  const event = (x, y) => ({ pointerType: 'mouse', button: 0, pointerId: 1, clientX: x, clientY: y, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} } })
  s.onCardDown(event(10,10), s.cards[0]); s.onCardMove(event(12,12))
  assert.equal(s.dragged.value, null, 'small movement remains a tap')
  s.onCardUp(event(12,12)); assert.equal(s.selected.value, 'a')
  s.placeCard(0); assert.equal(s.slots.value[0].id, 'a')
  s.onCardDown(event(10,10), s.cards[1]); hit(2)
  s.onCardMove(event(90,90)); assert.equal(s.over.value, 2)
  s.onCardUp(event(90,90)); assert.equal(s.slots.value[2].id, 'b')
  assert.equal(s.dragged.value, null)
  for (const destination of [[null, true], [3, false]]) {
    s.onCardDown(event(10,10), s.cards[2]); hit(...destination)
    s.onCardMove(event(90,90)); assert.equal(s.over.value, -1)
    s.onCardUp(event(90,90)); assert.equal(s.slots.value[3], null)
  }
  s.onCardDown(event(10,10), s.cards[2]); hit(1); s.onCardMove(event(90,90))
  s.cancelCard(); s.onCardUp(event(90,90))
  assert.equal(s.slots.value[1], null)
  assert.equal(s.dragged.value, null)
})

test('preset secondary page opens inside the preview and returns focus on close or apply', () => {
  const page = mountMiniature(), s = page.state
  let returned = 0
  const trigger = { currentTarget: { focus() { returned++ } } }
  s.selectCard('a'); s.placeCard(0)
  s.openPicker(trigger)
  assert.equal(s.pickerOpen.value, true)
  assert.equal(page.backFocus, 1)
  s.changePreset('2x2')
  assert.equal(s.pickerOpen.value, false)
  assert.equal(returned, 1)
  assert.equal(s.slots.value[0].id, 'a')
  s.openPicker(trigger); s.closePicker()
  assert.equal(s.pickerOpen.value, false)
  assert.equal(returned, 2)
  s.closePicker(); assert.equal(returned, 2, 'closing an already closed page must not move focus')
})

function mountPluginCarousel({ reduced = false, intersection = true, initialIndex = 0 } = {}) {
  const frames = new Map(), timers = new Map(), listeners = new Map()
  let mount, unmount, notify, next = 0, disconnected = 0
  const media = { matches: reduced, addEventListener: (name, fn) => listeners.set('media:' + name, fn), removeEventListener: name => listeners.delete('media:' + name) }
  const group = { offsetWidth: 1008, firstElementChild: { offsetWidth: 320 } }
  const element = { scrollLeft: 0, querySelector: () => group, scrollBy({ left }) { this.scrollLeft += left }, setPointerCapture() {}, releasePointerCapture() {} }
  const doc = { hidden: false, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  class Observer { constructor(fn) { notify = fn } observe() {} disconnect() { disconnected++ } }
  class SizeObserver { observe() {} disconnect() { disconnected++ } }
  const script = read('docs/.vitepress/theme/PluginCarousel.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const state = runInNewContext(script + '\n;({ paused, sync, normalize, measure, togglePlayback, step, onPointerEnter, onPointerLeave, onFocusIn, onFocusOut, onPointerDown, onPointerMove, onPointerUp, onClickCapture })', {
    defineProps: () => ({ initialIndex }),
    ref: value => ({ value: value === null ? element : value }),
    onMounted: fn => { mount = fn }, onUnmounted: fn => { unmount = fn },
    window: { matchMedia: () => media, ...(intersection ? { IntersectionObserver: Observer } : {}), ResizeObserver: SizeObserver, addEventListener() {}, removeEventListener() {} },
    document: doc, IntersectionObserver: Observer, ResizeObserver: SizeObserver,
    getComputedStyle: () => ({ columnGap: '24px' }),
    requestAnimationFrame: fn => { frames.set(++next, fn); return next }, cancelAnimationFrame: id => frames.delete(id),
    setTimeout: fn => { timers.set(++next, fn); return next }, clearTimeout: id => timers.delete(id)
  })
  mount()
  return { state, element, group, media, doc, frames, timers, listeners, unmount,
    visible(value) { notify?.([{ isIntersecting: value }]) },
    frame(time) { const [id, fn] = frames.entries().next().value; frames.delete(id); fn(time) },
    settle() { const [id, fn] = timers.entries().next().value; timers.delete(id); fn() },
    get disconnected() { return disconnected }
  }
}

test('plugin rail loops seamlessly and keeps its phase after resize', () => {
  const page = mountPluginCarousel(), s = page.state, element = page.element
  assert.equal(element.scrollLeft, 1032, 'start in the middle copy')
  page.visible(true)
  page.frame(100)
  for (let time = 116; time <= 1100; time += 16) page.frame(time)
  assert.ok(element.scrollLeft >= 1058 && element.scrollLeft <= 1061, 'automatic speed is about 28px per second')
  element.scrollLeft = 2064 + 17; s.normalize(); assert.equal(element.scrollLeft, 1032 + 17)
  element.scrollLeft = 1032 - 17; s.normalize(); assert.equal(element.scrollLeft, 2064 - 17)
  element.scrollLeft = 1032 * 1.25; page.group.offsetWidth = 1200; s.measure()
  assert.equal(element.scrollLeft, 1224 * 1.25)
  page.unmount(); assert.equal(page.frames.size, 0); assert.equal(page.disconnected, 2)
  assert.equal(page.listeners.size, 0)
})

test('plugin rail pauses for reading, manual navigation, background and reduced motion', () => {
  const page = mountPluginCarousel(), s = page.state
  page.visible(true); assert.equal(page.frames.size, 1)
  s.onPointerEnter({ pointerType: 'mouse' }); assert.equal(page.frames.size, 0)
  s.onPointerLeave(); assert.equal(page.frames.size, 1)
  s.onFocusIn({ target: { matches: () => true } }); assert.equal(page.frames.size, 0)
  s.onFocusOut({ currentTarget: { contains: () => false } }); assert.equal(page.frames.size, 1)
  s.onFocusIn({ target: { matches: () => false } }); assert.equal(page.frames.size, 1, 'mouse focus must not trap autoplay after resume')
  s.togglePlayback(); assert.equal(page.frames.size, 0)
  s.togglePlayback(); assert.equal(page.frames.size, 1)
  s.step(1); assert.equal(page.frames.size, 0); assert.equal(page.element.scrollLeft, 1376)
  page.settle(); assert.equal(page.frames.size, 1)
  page.doc.hidden = true; page.listeners.get('visibilitychange')(); assert.equal(page.frames.size, 0)
  page.doc.hidden = false; s.sync(); assert.equal(page.frames.size, 1)
  page.visible(false); assert.equal(page.frames.size, 0)
  page.visible(true); page.media.matches = true; page.listeners.get('media:change')(); assert.equal(page.frames.size, 0)
  s.step(-1); page.settle(); assert.equal(page.frames.size, 0, 'manual navigation remains available without autoplay')
  page.unmount(); assert.equal(page.timers.size, 0)
  for (const options of [{ reduced: true }, { intersection: false }]) {
    const fallback = mountPluginCarousel(options); fallback.visible(true)
    assert.equal(fallback.frames.size, 0); fallback.state.step(1); fallback.settle(); fallback.unmount()
  }
})

test('plugin rail drags horizontally without hijacking links or touch page scrolling', () => {
  const page = mountPluginCarousel(), s = page.state
  const pointer = { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 500, target: { closest: () => null } }
  page.visible(true); s.onPointerDown(pointer); assert.equal(page.frames.size, 0)
  s.onPointerMove({ pointerId: 1, clientX: 400 }); assert.equal(page.element.scrollLeft, 1132)
  s.onPointerUp(pointer); assert.equal(page.frames.size, 1)
  s.onPointerDown({ ...pointer, pointerType: 'touch' }); assert.equal(page.frames.size, 0)
  s.onPointerUp(pointer); assert.equal(page.frames.size, 1)
  s.onPointerDown({ ...pointer, target: { closest: () => ({}) } }); assert.equal(page.frames.size, 1)
  page.unmount()
})

test('plugin carousel renders downloads and keeps duplicate copies out of keyboard navigation', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  assert.ok(home.includes('aria-label="插件横向循环展示"'))
  assert.ok(home.includes('aria-label="暂停插件自动滚动"'))
  assert.ok(home.includes('aria-label="上一个插件"'))
  assert.ok(home.includes('aria-label="下一个插件"'))
  assert.equal((home.match(/class="carousel-group"/g) || []).length, 3)
  assert.equal((home.match(/class="carousel-group" aria-hidden="true"/g) || []).length, 2)
  assert.equal((home.match(/class="[^"]*\bhome-plugin-card\b[^"]*"/g) || []).length, displayPlugins.length * 3)
  for (const copy of home.split('<div class="carousel-group"').slice(1)) {
    if (!copy.startsWith(' aria-hidden="true"')) continue
    const cards = copy.match(/<article class="[^"]*\bhome-plugin-card\b[^"]*"[\s\S]*?<\/article>/g)
    assert.equal(cards.length, displayPlugins.length)
    for (const card of cards) for (const control of card.match(/<(?:a|button)\b[^>]*>/g)) assert.ok(control.includes('tabindex="-1"'))
  }
  for (const p of displayPlugins.filter(p => !p.platformPlugins)) {
    const primary = p.mirror || p.download
    assert.equal((home.match(new RegExp('href="' + primary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g')) || []).length, 3)
    if (p.mirror) assert.equal((home.match(new RegExp('href="' + p.download.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g')) || []).length, 3)
  }
})


test('dragging the full-card selection button does not activate a plugin', () => {
  const page = mountPluginCarousel(), s = page.state
  const event = { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 500, target: { closest: selector => {
    assert.equal(selector, 'a:not(.plugin-demo-trigger),button:not(.plugin-demo-trigger)')
    return null
  } } }
  let prevented = 0, stopped = 0
  const click = { preventDefault() { prevented++ }, stopPropagation() { stopped++ } }
  s.onPointerDown(event); s.onPointerMove({ pointerId: 1, clientX: 400 }); s.onPointerUp(event)
  s.onClickCapture(click)
  assert.equal(prevented, 1); assert.equal(stopped, 1)
  s.onPointerDown(event); s.onPointerUp(event); s.onClickCapture(click)
  assert.equal(prevented, 1, 'a tap or click must reach the actual selection button')
  s.onClickCapture(click); assert.equal(prevented, 1, 'keyboard activation must remain available')
  s.onPointerDown(event); s.onPointerMove({ pointerId: 1, clientX: 400 }); s.onPointerUp({ ...event, type: 'pointercancel' })
  s.onClickCapture(click); assert.equal(prevented, 1, 'a canceled gesture must not block the next keyboard activation')
  page.unmount()
})

test('platform card links remain draggable after the carousel wraps and clicks still navigate', () => {
  const page = mountPluginCarousel(), s = page.state
  const overlayLink = { closest: selector => {
    // A full-card anchor must be allowed to start a drag, unlike action links.
    assert.equal(selector, 'a:not(.plugin-demo-trigger),button:not(.plugin-demo-trigger)')
    return null
  } }
  const pointer = { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 500, target: overlayLink }
  for (let turn = 0; turn < 2; turn++) {
    page.element.scrollLeft = 2064 + 20
    s.normalize()
    const before = page.element.scrollLeft
    s.onPointerDown(pointer)
    s.onPointerMove({ pointerId: 1, clientX: 350 })
    assert.equal(page.element.scrollLeft, before + 150)
    s.onPointerUp(pointer)
    let blocked = false
    s.onClickCapture({ preventDefault() { blocked = true }, stopPropagation() {} })
    assert.ok(blocked, 'dragging the full-card link must not open its download page')
  }
  let blocked = false
  s.onPointerDown(pointer); s.onPointerUp(pointer)
  s.onClickCapture({ preventDefault() { blocked = true }, stopPropagation() {} })
  assert.equal(blocked, false, 'a simple click must still open the platform selection page')
  page.unmount()
})

test('plugin cards expose full-card selection and render concrete feature details below', () => {
  const home = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const panel = home.split('id="plugin-demo"')[1].split('plugin-compatibility')[0]
  for (const p of displayPlugins) {
    assert.ok(p.features.length > 0)
    const label = p.platformPlugins ? '选择' + p.name + '下载' : '查看' + p.name + '的具体功能'
    assert.ok(home.includes('aria-label="' + label + '"'))
  }
  assert.ok(panel.includes('比赛二路同步自动演示'))
  assert.ok(panel.includes('match-sync-demo'))
  assert.ok(panel.includes('aria-label="二路演示进度"'))
  assert.ok(panel.includes('videos/match-sync-recording.mp4'))
  assert.ok(panel.includes('合并弹幕'))
  assert.ok(!home.includes('已选中 · 功能在下方'))
  assert.ok(!home.includes('点击查看具体功能'))
  const selected = home.match(/<article class="[^"]*is-selected[^"]*"[\s\S]*?<\/article>/g)
  assert.equal(selected.length, 3)
  for (const card of selected) assert.ok(card.includes('比赛二路同步'))
  assert.ok(home.includes('id="home-intro"'))
  assert.ok(home.includes('aria-label="返回首页介绍"'))
  assert.ok(home.includes('aria-controls="plugin-demo"'))
})


test('plugin carousel initially shows the selected match-sync card', () => {
  const page = mountPluginCarousel({ initialIndex: 2 })
  assert.equal(page.element.scrollLeft, 1720)
  page.unmount()
})

const platformPreviews = JSON.parse(read('docs/data/platform-previews.json'))
function mountPlatformPreview(plugin) {
  const script = read('docs/.vitepress/theme/PlatformPreview.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  return runInNewContext(script + '\n;({ active, preview, select, anchor, line })', {
    previews:platformPreviews, defineProps:() => ({ plugin }), computed:fn => ({ get value() { return fn() } }), ref:value => ({ value })
  })
}

test('every platform screenshot region has a selectable numbered label and a matching leader endpoint', () => {
  for (const [plugin,count] of [[plugins[0],6],[plugins[1],9]]) {
    const s = mountPlatformPreview(plugin)
    assert.equal(s.preview.value.cells.length,count)
    assert.ok(existsSync(resolve(root,'docs/public/previews/' + s.preview.value.image)))
    for (let i = 0; i < count; i++) {
      const [x,y,w,h] = s.preview.value.cells[i].rect
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 100 && y + h <= 100)
      s.select(i); assert.equal(s.active.value,i)
      assert.ok(s.line(i).startsWith(`${s.anchor(i).x},${s.anchor(i).y}`))
      if (s.preview.value.cells[i].icon) assert.ok(existsSync(resolve(root,'docs/public/platforms/' + s.preview.value.cells[i].icon)))
    }
    s.select(99); assert.equal(s.active.value,count - 1)
  }
})

test('platform previews preserve unconfirmed identities and load screenshots instead of videos', () => {
  const source = read('docs/.vitepress/theme/PlatformPreview.vue'), home = read('docs/.vitepress/theme/HomePage.vue')
  assert.ok(source.includes("cell.platform || '平台待确认'"))
  assert.ok(source.includes('class="platform-leaders"'))
  assert.ok(!source.includes('<video')); assert.ok(!source.includes('requestAnimationFrame'))
  assert.ok(home.includes('<PlatformPreview v-else-if="platformPreviews[plugins[previewPlugin].id]" :key="plugins[previewPlugin].id"'))
  assert.ok(!home.includes('PluginRecording'))
  assert.ok(source.includes('grid-template-columns:repeat(2,minmax(0,1fr))'))
})


function mountBackToIntro({ reduced = false, hasAnchor = true, anchorTop = 1000 } = {}) {
  let mount, unmount, focused = false
  const listeners = new Map(), frames = new Map(), calls = []
  const win = { scrollY: 2500, innerHeight: 1000, matchMedia: () => ({ matches: reduced }), scrollTo: value => calls.push(value),
    addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  const script = read('docs/.vitepress/theme/BackToIntro.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const state = runInNewContext(script + '\n;({ visible, introTop, update, returnToIntro })', {
    ref: value => ({ value }), onMounted: fn => { mount = fn }, onUnmounted: fn => { unmount = fn }, window: win,
    document: { documentElement: {}, getElementById: id => id === 'home-intro' ? hasAnchor && { getBoundingClientRect: () => ({ top: anchorTop - win.scrollY }) } : { focus(options) { focused = options.preventScroll } } },
    getComputedStyle: () => ({ getPropertyValue: () => '64px' }), requestAnimationFrame: fn => { frames.set(1, fn); return 1 }, cancelAnimationFrame: id => frames.delete(id)
  })
  mount()
  return { state, win, calls, listeners, frames, unmount, get focused() { return focused } }
}

test('return button aligns the introduction below the navigation', () => {
  for (const reduced of [false,true]) {
    const page = mountBackToIntro({ reduced }), s = page.state
    assert.equal(s.visible.value, true); assert.equal(s.introTop(), 936)
    s.returnToIntro(); assert.equal(page.calls[0].top, 936)
    assert.equal(page.calls[0].behavior, reduced ? 'instant' : 'smooth'); assert.ok(page.focused)
    page.win.scrollY = 936; s.update(); assert.equal(s.visible.value, false)
    page.listeners.get('scroll')(); page.unmount(); assert.equal(page.frames.size, 0); assert.equal(page.listeners.size, 0)
  }
  const firstScreen = mountBackToIntro({ anchorTop: 0 })
  firstScreen.state.returnToIntro()
  assert.equal(firstScreen.calls[0].top, 0)
  firstScreen.unmount()
  const missing = mountBackToIntro({ hasAnchor: false }); missing.state.returnToIntro(); assert.equal(missing.calls.length, 0); assert.equal(missing.state.visible.value, false); missing.unmount()
})


const { MATCH_DURATION, matchTourFrame } = await import('../docs/.vitepress/theme/match-tour.mjs')
function mountMatchDemo({ reduced = false, observerSupported = true, rejectPlay = false } = {}) {
  const script = read('docs/.vitepress/theme/MatchSyncDemo.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  let mount, unmount, observe, motionChange
  const listeners = new Map()
  const motion = { matches:reduced, addEventListener:(_,fn) => { motionChange = fn }, removeEventListener:() => { motionChange = null } }
  const doc = { hidden:false, addEventListener:(name,fn) => listeners.set(name,fn), removeEventListener:name => listeners.delete(name) }
  const player = { currentTime:0, paused:true, muted:false, plays:0, pauses:0,
    play() { this.plays++; this.paused = false; return rejectPlay ? Promise.reject(new Error('autoplay blocked')) : Promise.resolve() },
    pause() { this.pauses++; this.paused = true } }
  const context = { MATCH_DURATION, matchTourFrame, computed:fn => ({ get value() { return fn() } }), ref:value => ({ value }),
    onMounted:fn => { mount = fn }, onUnmounted:fn => { unmount = fn }, document:doc, window:{ matchMedia:() => motion } }
  if (observerSupported) context.IntersectionObserver = class { constructor(fn) { observe = fn } observe() {} disconnect() { observe = null } }
  const state = runInNewContext(script + '\n;({ steps, active, video, time, frame, focusedStep, reduced, blocked, readTime, sync })', context)
  state.video.value = player; mount()
  return { state, player, doc, listeners, unmount,
    visibility(value) { observe([{ isIntersecting:value }]) },
    motion(value) { motion.matches = value; motionChange() } }
}

test('video annotation chapters follow the existing 28-second recording boundaries', () => {
  assert.equal(MATCH_DURATION,28000)
  for (const [time,active] of [[0,0],[5999,0],[6000,1],[15999,1],[16000,2],[22999,2],[23000,3],[28000,3]]) {
    const frame = matchTourFrame(time)
    assert.equal(frame.active,active); assert.ok(frame.progress >= 0 && frame.progress <= 1)
  }
  assert.equal(matchTourFrame(-100).active,0)
})

test('annotations use media time for playback, seeking and looping instead of a separate clock', () => {
  const p = mountMatchDemo(), s = p.state
  for (const [seconds,active] of [[0,0],[7,1],[17,2],[24,3],[0,0]]) {
    p.player.currentTime = seconds; s.readTime()
    assert.equal(s.time.value,seconds * 1000); assert.equal(s.active.value,active)
    assert.equal(s.focusedStep.value,s.steps[active])
  }
  const source = read('docs/.vitepress/theme/MatchSyncDemo.vue')
  assert.ok(source.includes('@timeupdate="readTime"')); assert.ok(source.includes('@seeking="readTime"'))
  assert.ok(!source.includes('requestAnimationFrame')); assert.ok(!source.includes('setInterval'))
  p.unmount()
})

test('recording pauses offscreen, in background and for reduced motion and guards pending playback', async () => {
  const p = mountMatchDemo()
  assert.equal(p.player.plays,0)
  p.visibility(true); await Promise.resolve(); assert.equal(p.player.paused,false); assert.equal(p.player.muted,true)
  p.visibility(false); assert.equal(p.player.paused,true)
  p.visibility(true); p.doc.hidden = true; p.listeners.get('visibilitychange')()
  await Promise.resolve(); assert.equal(p.player.paused,true)
  p.doc.hidden = false; p.listeners.get('visibilitychange')(); await Promise.resolve(); assert.equal(p.player.paused,false)
  p.motion(true); assert.equal(p.player.paused,true)
  p.motion(false); p.unmount(); await Promise.resolve(); assert.equal(p.player.paused,true); assert.equal(p.listeners.size,0)
  const reduced = mountMatchDemo({ reduced:true }); reduced.visibility(true); assert.equal(reduced.player.plays,0); reduced.unmount()
  const fallback = mountMatchDemo({ observerSupported:false }); await Promise.resolve(); assert.equal(fallback.player.paused,false); fallback.unmount()
  const blocked = mountMatchDemo({ rejectPlay:true }); blocked.visibility(true); await Promise.resolve(); await Promise.resolve(); assert.equal(blocked.state.blocked.value,true); blocked.unmount()
})

test('passive match preview combines real recording and overlay without simulated controls or screenshot stand-ins', () => {
  const home = readFileSync(resolve(dist,'index.html'),'utf8')
  const panel = home.split('id="plugin-demo"')[1].split('plugin-compatibility')[0]
  for (const item of ['<video','videos/match-sync-recording.mp4','class="match-spotlight"','二路演示进度']) assert.ok(panel.includes(item),item)
  for (const removed of ['<button','<input','<select','previews/match-sync.webp','match-detail','match-cursor','match-comments']) assert.ok(!panel.includes(removed),removed)
  const source = read('docs/.vitepress/theme/MatchSyncDemo.vue')
  assert.ok(!source.includes('@click')); assert.ok(!source.includes('@input'))
  assert.ok(source.includes('muted loop playsinline')); assert.ok(!source.includes(' controls'))
  assert.ok(source.includes('prefers-reduced-motion')); assert.ok(source.includes('aria-current='))
})

test('confirmed domestic identities include six local cached avatars and overseas cell two is corrected', () => {
  const cells = platformPreviews.domestic_live.cells
  assert.deepEqual(cells.map(c => c.name),['APEX-QQ','DF三明治3Mz','皮特174','老张zzzzzzzzZ','Jackyar','APEX-文轩WenXx'])
  assert.deepEqual(cells.map(c => c.platform),['抖音','斗鱼','B站','斗鱼','斗鱼','抖音'])
  for (const c of cells) assert.ok(existsSync(resolve(root,'docs/public/previews/avatars/' + c.avatar)))
  assert.equal(platformPreviews.global_live.cells[1].name,'波風水雞')
  assert.equal(platformPreviews.global_live.cells[1].platform,'Twitch')
})

test('wall position exchanges apply in the requested sequence while position 56 receives the final supplied recording', () => {
  const script = read('docs/.vitepress/theme/SplashWall.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  const { IMAGE_ORDER, buildImageTiles } = runInNewContext(script + '\n;({ IMAGE_ORDER, buildImageTiles })', {
    withBase:value => value, ref:value => ({ value }), reactive:value => value, onMounted() {}, onUnmounted() {}
  })
  const expected = new Map([[20,6],[6,20],[52,7],[7,52],[42,22],[22,42],[19,9],[9,19],[8,53],[23,8],[53,23],[15,17],[17,15]])
  for (let position=1;position<=56;position++) assert.equal(IMAGE_ORDER[position - 1],expected.get(position) ?? position,`position ${position}`)
  assert.equal(IMAGE_ORDER.length,56); assert.equal(new Set(IMAGE_ORDER).size,56)
  assert.ok(existsSync(resolve(root,'docs/public/wall/56.webp')))
  for (const columns of [14,8]) {
    const tiles = buildImageTiles(columns)
    assert.equal(tiles.size,224)
    assert.equal([...tiles.values()].filter(image => image === 56).length,4)
  }
})

test('overseas preview omits the removed explanatory caption without leaving an empty caption', () => {
  assert.equal(platformPreviews.global_live.note,'')
  const source = read('docs/.vitepress/theme/PlatformPreview.vue')
  assert.ok(source.includes('<figcaption v-if="preview.note">'))
  assert.ok(!JSON.stringify(platformPreviews).includes('九格取自宣传片剪辑'))
})

test('final viewing copy retains the concise tip and removes the match footer note', () => {
  const viewing = read('docs/.vitepress/theme/FeatureDemo.vue')
  assert.ok(viewing.includes('看光标演示，也可以亲手试试。</p>'))
  assert.ok(!viewing.includes('预览只演示操作，不播放直播声音。'))
  assert.ok(!read('docs/.vitepress/theme/MatchSyncDemo.vue').includes('match-demo-note'))
})

function mountWallImages({ supported = true } = {}) {
  const observers = []
  const script = read('docs/.vitepress/theme/SplashWall.vue').split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm,'')
  const context = { ref:value => ({ value }), reactive:value => value, withBase:value => value, nextTick:fn => fn(), onMounted() {}, onUnmounted() {} }
  if (supported) context.IntersectionObserver = class {
    constructor(callback,options) { this.callback = callback; this.options = options; this.targets = []; this.closed = false; observers.push(this) }
    observe(tile) { this.targets.push(tile) }
    disconnect() { this.closed = true }
  }
  const state = runInNewContext(script + '\n;({ section, imageTiles, imageSource, imageSourceSet, FIRST_IMAGES, requestedImages, fullImages, requestImage, loadNearby, observeImages, wall, offset, period, centerShift, applyTransform, setTiles:tiles => { tileNodes = tiles } })',context)
  state.section.value = {}
  return { state, observers }
}

test('the repeated grid wraps the combined drag and centering offset on both axes', () => {
  const { state } = mountWallImages()
  state.wall.value = { style: {} }
  Object.assign(state.period, { x: 1400, y: 880 })
  Object.assign(state.centerShift, { x: 100, y: 55 })
  Object.assign(state.offset, { x: 690, y: 430 })
  state.applyTransform()
  const atEdge = state.wall.value.style.transform
  assert.ok(atEdge.includes('-610.0px') && atEdge.includes('-395.0px'), atEdge)
  state.offset.x -= 3 * state.period.x
  state.offset.y += 2 * state.period.y
  state.applyTransform()
  assert.equal(state.wall.value.style.transform, atEdge)
})

test('first-view wall images start from HTML with responsive clear sources instead of a blurry sprite', () => {
  const home = readFileSync(resolve(dist,'index.html'),'utf8')
  const wall = home.match(/<section class="splash"[\s\S]*?<\/section>/)[0]
  assert.equal((wall.match(/data-source=/g) || []).length,224)
  assert.equal((wall.match(/<img[^>]*\ssrc=/g) || []).length,100)
  assert.equal((wall.match(/<img[^>]*\ssrcset=/g) || []).length,100)
  assert.equal((wall.match(/fetchpriority="high"/g) || []).length,36)
  assert.ok(wall.includes(`${base}wall/thumbs/01.webp 640w, ${base}wall/01.webp 1280w`))
  assert.ok(wall.includes('sizes="(max-width: 840px) max(152px, 44vw), max(19vw, 23svh)"'))
  assert.ok(!wall.includes('wall/preview.webp'))
  const source = read('docs/.vitepress/theme/SplashWall.vue')
  const imageStyle = source.split('.splash-tile img {')[1].split('}')[0]
  assert.ok(!imageStyle.includes('opacity'), 'loaded images must not wait for a JavaScript load flag to become visible')
  let originals = 0, thumbs = 0
  for (let i=1;i<=56;i++) {
    const file = String(i).padStart(2,'0') + '.webp'
    originals += readFileSync(resolve(root,'docs/public/wall',file)).length
    thumbs += readFileSync(resolve(root,'docs/public/wall/thumbs',file)).length
  }
  assert.ok(thumbs < originals * .45, 'clear thumbnails must reduce full-wall image bytes by over 55%')
})

test('visible wall copies share one image request and hover upgrades only the selected identity', () => {
  const { state:s, observers } = mountWallImages()
  const positions = [...s.imageTiles.value.entries()]
  const [first,id] = positions.find(([,value]) => !s.FIRST_IMAGES.has(value)), copies = positions.filter(([,value]) => value === id).map(([position]) => position)
  const initial = s.requestedImages.value.size
  assert.equal(initial,25)
  assert.equal(s.imageSource(first),undefined)
  assert.equal(s.imageSourceSet(first),undefined)
  const targets = [{ dataset:{ image:String(id) } },{ dataset:{ image:String(id) } },{ dataset:{ image:'56' } }]
  s.setTiles(targets); s.observeImages()
  assert.equal(observers[0].options.root,s.section.value)
  assert.equal(observers[0].options.rootMargin,'96px')
  observers[0].callback(targets.map((target,index) => ({ target,isIntersecting:index < 2 })))
  assert.equal(s.requestedImages.value.size,initial + 1)
  assert.equal(s.requestedImages.value.has(56),id === 56)
  const file = String(id).padStart(2,'0') + '.webp'
  for (const position of copies) assert.equal(s.imageSource(position),'/wall/thumbs/' + file)
  assert.equal(s.imageSourceSet(first),`/wall/thumbs/${file} 640w, /wall/${file} 1280w`)
  s.requestImage(id,true)
  for (const position of copies) assert.equal(s.imageSource(position),'/wall/' + file)
  assert.equal(s.fullImages.value.size,1)
  assert.equal(s.imageSourceSet(first),undefined)
  s.observeImages(); assert.ok(observers[0].closed)
})

test('wall without IntersectionObserver retains responsive clear sources and cleans up on unmount', () => {
  const { state:s } = mountWallImages({ supported:false })
  s.observeImages(); assert.equal(s.requestedImages.value.size,56); assert.equal(s.fullImages.value.size,0)
  for (const [position,id] of s.imageTiles.value) {
    assert.ok(s.imageSource(position).endsWith(`/thumbs/${String(id).padStart(2,'0')}.webp`))
    assert.ok(s.imageSourceSet(position).endsWith('1280w'))
  }
  const source = read('docs/.vitepress/theme/SplashWall.vue')
  assert.ok(source.includes('onUnmounted(() => {\n  imageObserver?.disconnect()'))
  assert.ok(source.includes('nextTick(observeImages)'))
  assert.ok(source.includes('decoding="async"'))
  assert.ok(source.includes('.splash-tile { animation: none; transition: none; }'))
})
