import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const theme = file => readFileSync(new URL('../docs/.vitepress/theme/' + file, import.meta.url), 'utf8')
const component = theme('DockNav.vue')

test('the homepage requests the full software and plugin route modules before the live wall', () => {
  const read = file => readFileSync(new URL('../docs/.vitepress/dist/' + file, import.meta.url), 'utf8')
  const home = read('index.html')
  const head = home.split('</head>')[0]
  const hashes = JSON.parse(read('hashmap.json'))
  const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
  for (const page of ['software.md', 'plugins_index.md']) {
    const script = 'assets/' + page + '.' + hashes[page] + '.js'
    assert.ok(read(script).length > 0)
    assert.ok(head.includes(`rel="modulepreload" href="${base}${script}" fetchpriority="high"`), script)
  }
  assert.match(home, /<a [^>]*class="dock-item"[^>]*target="_self"/)
  assert.match(home, /<img class="software-shot"[^>]*loading="lazy"/)
})

test('navigation tracks the rendered route and snaps to resized links without replaying the slide', () => {
  const script = component.split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const events = new Map()
  const page = { value: { relativePath: 'plugins/ddtracker.md' } }
  let mount, unmount, changeRoute, paint
  const { nav, marker } = runInNewContext(script + '\n;({ nav, marker })', {
    useData: () => ({ page }),
    computed: get => ({ value: get() }),
    ref: value => ({ value }),
    watch(source, callback, options) {
      assert.equal(source(), 'plugins/ddtracker.md')
      page.value.relativePath = 'plugins/index.md'
      assert.equal(source(), 'plugins/index.md')
      assert.equal(options.flush, 'post')
      changeRoute = callback
    },
    onMounted: fn => { mount = fn },
    onUnmounted: fn => { unmount = fn },
    requestAnimationFrame: fn => { paint = fn },
    cancelAnimationFrame: () => { paint = undefined },
    window: {
      addEventListener: (name, fn) => events.set(name, fn),
      removeEventListener(name, fn) { assert.equal(events.get(name), fn); events.delete(name) }
    }
  })
  assert.equal(marker.value, null)
  let link = { offsetLeft: 64, offsetWidth: 46 }
  nav.value = { querySelector(selector) {
    assert.equal(selector, '[aria-current="page"]:not([data-download])')
    return link
  } }
  mount()
  paint()
  assert.equal(marker.value['--link-left'], '64px')
  assert.equal(marker.value.transitionDuration, '0ms')
  changeRoute()
  link.offsetLeft = 136
  paint()
  assert.equal(marker.value['--link-left'], '136px')
  assert.equal(marker.value.transitionDuration, undefined)
  link = { offsetLeft: 16, offsetWidth: 44 }
  events.get('resize')()
  paint()
  assert.equal(marker.value['--link-width'], '44px')
  assert.equal(marker.value['--link-left'], '16px')
  assert.equal(marker.value.transitionDuration, '0ms')
  link = null
  changeRoute()
  paint()
  assert.equal(marker.value, null, 'the separate download action uses its own selection ring')
  unmount()
  assert.equal(paint, undefined)
  assert.equal(events.size, 0)
})

test('documentation sidebars keep the same site header and compact search as the homepage', () => {
  const css = theme('dock.css')
  assert.match(css, /\.VPNavBar \.wrapper > \.container\s*\{\s*max-width: min\(1520px, 89vw\)/)
  assert.match(css, /\.VPNavBar\.has-sidebar \.container > \.title\s*\{[^}]*position: static; padding: 0; width: auto/)
  assert.match(css, /\.VPNavBar\.has-sidebar \.container > \.content\s*\{\s*padding: 0;/)
  assert.doesNotMatch(css, /\.VPNavBar\.has-sidebar [^{]*(?:\.wrapper|\.VPNavBarSearch|\.DocSearch-Button|\.dock-item)/)
  assert.match(css, /@media \(max-width: 959px\)[^@]*\.wrapper > \.container\s*\{ max-width: 100%;/)
})

test('desktop sidebar collapse leaves the toggle available and releases space only on desktop', () => {
  const css = theme('documents.css')
  const desktop = css.split('@media screen and (min-width: 960px) {')[1].split('@media')[0]
  assert.match(css, /\.doc-sidebar-tools\s*\{ display: none;/)
  assert.match(desktop, /\.doc-sidebar-tools\s*\{[^}]*position: fixed;/)
  assert.match(desktop, /\.sidebar-collapsed \.VPSidebar\s*\{[^}]*visibility: hidden;/)
  assert.match(desktop, /\.sidebar-collapsed \.VPContent\.has-sidebar\s*\{[^}]*padding-left:[^;]+vp-layout-max-width/)
  assert.match(css, /@media screen and \(min-width: 960px\) and \(prefers-reduced-motion: no-preference\)[^@]+transition: padding-left/)
})

test('one decorative marker slides only when motion is allowed', () => {
  const css = theme('dock.css')
  assert.match(component, /<\/a>\s*<span v-if="marker" class="dock-marker"[^>]*aria-hidden="true"/)
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.dock-marker\s*\{\s*transition: transform/)
  assert.match(css, /\.dock-nav:not\(\[data-tracked\]\)[^{}]*\[aria-current="page"\]::before/)
  assert.match(css, /\.dock-marker\s*\{[^}]*var\(--link-width\) \/ 2/)
})
