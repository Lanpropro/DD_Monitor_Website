import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const repository = 'https://github.com/Lanpropro/DD_Monitor_Plugins'
const link = repository + '/issues/new?template=4-community.yml'
const guideLink = (process.env.SITE_BASE || '/DD_Monitor_Website/') + 'guide/contribute'

test('home and plugin catalog share a static submission entry without accounts or status tracking', () => {
  const component = read('docs/.vitepress/theme/PluginSubmission.vue')
  assert.ok(read('docs/.vitepress/theme/HomePage.vue').includes('<PluginSubmission />'))
  assert.ok(read('docs/plugins/index.md').includes('<PluginSubmission />'))
  assert.ok(read('docs/.vitepress/theme/index.js').includes("app.component('PluginSubmission', PluginSubmission)"))
  assert.ok(component.includes(link))
  assert.match(component, /公开 GitHub 仓库.*稳定版.*ZIP/)
  assert.match(component, /仓库所有者.*收录后.*无需重复申请/)
  assert.ok(component.includes('target="_blank" rel="noopener noreferrer"'))
  assert.ok(component.includes('@media (max-width: 760px)'))
  assert.doesNotMatch(component, /<form|<input|fetch\(|localStorage|sessionStorage|Authorization|oauth|审核状态|拒绝原因/i)
})

test('the submission card stays compact on wide screens without shrinking its tap targets', () => {
  const css = read('docs/.vitepress/theme/PluginSubmission.vue').split('<style scoped>')[1]
  assert.match(css, /\.plugin-submission\s*\{[^}]*max-width: 880px/)
  assert.doesNotMatch(css, /\dvw\b/)
  assert.match(css, /\.submission-actions a\s*\{[^}]*min-height: 44px/)
})

test('the submission star enters, responds to hover and keeps its static shape with reduced motion', () => {
  const component = read('docs/.vitepress/theme/PluginSubmission.vue')
  const [base, motion] = component.split('@media (prefers-reduced-motion: no-preference)')
  assert.match(base, /class="plugin-submission"[^>]* data-reveal/)
  assert.ok(base.includes("--icon: url('./github.svg')"))
  assert.match(read('docs/.vitepress/theme/github.svg'), /<path[^>]* d="M/)
  assert.doesNotMatch(base, /\b(?:animation|transition|transform):/)
  assert.match(motion, /\.plugin-submission:not\(\.reveal-pending\).*animation: star-in/)
  assert.match(motion, /\.star-plugin.*:hover.*:focus-visible.*rotate\(/)
  assert.match(motion, /\.submission-actions:has\(a:active\).*scale\(/)
})

test('home and catalog link to the guide and keep first-time registration and Star separate', () => {
  for (const page of ['index.html', 'plugins/index.html']) {
    const html = read('docs/.vitepress/dist/' + page)
    const card = html.match(/<section[^>]*aria-label="申请收录社区插件"[\s\S]*?<\/section>/)?.[0]
    assert.ok(card, page)
    assert.equal((card.match(/vpi-social-github/g) || []).length, 2, page)
    const [guide, ...actions] = card.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g)
    assert.equal(decodeURI(guide[1]), guideLink, page)
    assert.match(guide[0], /查看贡献指南/)
    assert.deepEqual(actions.map(a => a[1]), [link, repository], page)
    assert.match(actions[0][0], /申请收录/)
    assert.match(actions[1][0], /aria-label="[^"]*GitHub[^"]*Star"[^>]*>[\s\S]*<\/svg>\s*Star/)
    for (const [action] of actions) assert.match(action, /target="_blank" rel="noopener noreferrer"/)
    assert.doesNotMatch(html, /href="\/DD_Monitor_Website\/https:/)
  }
})

test('the contribution and feedback guides distinguish community releases, source PRs and issue channels', () => {
  const guide = decodeURI(read('docs/.vitepress/dist/guide/contribute.html'))
  const feedback = decodeURI(read('docs/.vitepress/dist/guide/feedback.html'))
  assert.ok(guide.includes('id="贡献插件"'))
  for (const url of [
    'https://github.com/Lanpropro/DD_Monitor_Plugin_Template/generate', link,
    repository + '/blob/main/CONTRIBUTING.md#日常开发与-pr'
  ]) assert.ok(guide.includes(`href="${url}"`), url)
  for (const url of [
    'https://github.com/Lanpropro/DD_Monitor_CE/issues',
    repository + '/blob/main/community/README.md', repository + '/issues/new/choose'
  ]) assert.ok(feedback.includes(`href="${url}"`), url)
  assert.match(guide, /\[社区插件\].*验收/)
  assert.match(guide, /无需重复申请/)
  for (const content of [guide, feedback, read('README.md'), read('docs/.vitepress/theme/PluginSubmission.vue')]) {
    assert.doesNotMatch(content, /plugin-submission\.yml|SUBMISSIONS\.md|无需 Fork 或创建 PR/)
  }
})

test('integrated home retains submission entry alongside annotated previews and match focus controls', () => {
  const home = read('docs/.vitepress/theme/HomePage.vue')
  const showcase = read('docs/.vitepress/theme/PluginShowcase.vue')
  assert.match(home, /<PluginShowcase \/>[\s\S]*<PluginSubmission \/>/)
  assert.ok(showcase.includes('<PluginRecording v-if="plugin === selected"'))
  const recording = read('docs/.vitepress/theme/PluginRecording.vue')
  assert.ok(recording.includes('<PlatformPreview v-if="showMap"'))
  assert.ok(recording.includes('class="match-spotlight"'))
  const html = read('docs/.vitepress/dist/index.html')
  for (const feature of ['aria-label="申请收录社区插件"','同步标注','aria-label="二路演示进度"','videos/match-sync-recording.mp4']) assert.ok(html.includes(feature),feature)
})
