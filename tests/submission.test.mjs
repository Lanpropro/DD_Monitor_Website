import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const repository = 'https://github.com/Lanpropro/DD_Monitor_Plugins'
const link = repository + '/issues/new?template=plugin-submission.yml'

test('home and plugin catalog share a static submission entry without accounts or status tracking', () => {
  const component = read('docs/.vitepress/theme/PluginSubmission.vue')
  assert.ok(read('docs/.vitepress/theme/HomePage.vue').includes('<PluginSubmission />'))
  assert.ok(read('docs/plugins/index.md').includes('<PluginSubmission />'))
  assert.ok(read('docs/.vitepress/theme/index.js').includes("app.component('PluginSubmission', PluginSubmission)"))
  assert.ok(component.includes(link))
  assert.ok(component.includes('网页无需注册'))
  assert.ok(component.includes('需要 GitHub 账号'))
  assert.ok(component.includes('无需 Fork 或创建 PR'))
  assert.ok(component.includes('target="_blank" rel="noopener noreferrer"'))
  assert.ok(component.includes('@media (max-width: 760px)'))
  assert.doesNotMatch(component, /<form|<input|fetch\(|localStorage|sessionStorage|Authorization|oauth|审核状态|拒绝原因/i)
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

test('home and catalog provide separate submission and repository links on the split button', () => {
  for (const page of ['index.html', 'plugins/index.html']) {
    const html = read('docs/.vitepress/dist/' + page)
    const card = html.match(/<section[^>]*aria-label="提交新插件"[\s\S]*?<\/section>/)?.[0]
    assert.ok(card, page)
    assert.equal((card.match(/vpi-social-github/g) || []).length, 2, page)
    const actions = [...card.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g)]
    assert.deepEqual(actions.map(a => a[1]), [link, repository], page)
    assert.match(actions[0][0], /提交新插件/)
    assert.match(actions[1][0], /aria-label="[^"]*GitHub[^"]*Star"[^>]*>[\s\S]*<\/svg>\s*Star/)
    for (const [action] of actions) assert.match(action, /target="_blank" rel="noopener noreferrer"/)
    assert.doesNotMatch(html, /href="\/DD_Monitor_Website\/https:/)
  }
})

test('integrated home retains submission entry alongside annotated previews and match focus controls', () => {
  const home = read('docs/.vitepress/theme/HomePage.vue')
  const showcase = read('docs/.vitepress/theme/PluginShowcase.vue')
  assert.match(home, /<PluginShowcase \/>[\s\S]*<PluginSubmission \/>/)
  for (const component of ['<MatchSyncDemo v-if=', '<PlatformPreview v-else']) assert.ok(showcase.includes(component), component)
  const html = read('docs/.vitepress/dist/index.html')
  for (const feature of ['aria-label="提交新插件"','class="match-spotlight"','aria-label="二路演示进度"','videos/match-sync-recording.mp4']) assert.ok(html.includes(feature),feature)
})
