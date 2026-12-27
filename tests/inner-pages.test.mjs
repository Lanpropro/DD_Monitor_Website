import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { movedGuideSection } from '../docs/.vitepress/theme/guide-redirect.mjs'
import { catalogEntries, countPlugins, displayPlugins, platformGroups, pluginContributors } from '../docs/data/plugin-display.mjs'
import release from '../docs/data/software-release.json' with { type: 'json' }
import plugins from '../docs/data/plugins.json' with { type: 'json' }

const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
const guideArticles = {
  guide: ['从下载到第一面直播墙', '启动软件'],
  'guide/plugins': ['安装与升级插件', '安装插件', '升级或禁用插件'],
  'guide/platforms': ['添加其他平台直播间', '国内直播', '海外直播'],
  'guide/faq': ['常见问题', '插件导入成功-却不能播放', '有画面-没有聊天', '画质名称为什么不是统一的-1080p', '海外直播加载失败'],
  'guide/feedback': ['反馈问题', '选择反馈渠道', '提供复现信息'],
  'guide/contribute': ['贡献插件', '首次申请收录社区插件', '收录后如何更新', '如何直接贡献源码']
}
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

test('software features and guide shortcuts link to the corresponding article headings', () => {
  const software = read('software')
  const features = within(software, /<nav class="feature-links"[\s\S]*?<\/nav>/)
  const ids = [...features.matchAll(/href="#([^"]+)"/g)].map(m => decodeURIComponent(m[1]))
  assert.equal(new Set(ids).size, 3)
  for (const id of ids) assert.ok(software.includes(`<h2 id="${id}"`), id)

  const guide = decodeURI(read('guide'))
  assert.ok(guide.includes('href="#启动软件"'))
  assert.ok(guide.includes(`href="${base}download#windows-安装器"`))
  assert.ok(read('download').includes('id="windows-安装器"'))
  assert.ok(guide.includes(`src="${base}screenshots/landscape.webp"`))
  assert.ok(guide.includes('id="启动软件"'))
})

test('guide sidebar links to separate articles with only their own topic headings', () => {
  for (const [page, [title]] of Object.entries(guideArticles)) {
    const html = read(page)
    const sidebar = within(html, /<aside[^>]*class="VPSidebar"[^>]*>[\s\S]*?<\/aside>/)
    assert.ok(!sidebar.includes(`href="${base}guide#`), page)
    assert.ok(html.includes(`<h1 id="${title}"`), page)
    for (const [target, headings] of Object.entries(guideArticles)) {
      assert.ok(sidebar.includes(`href="${base}${target}"`), `${page} → ${target}`)
      for (const heading of headings) {
        assert.equal(html.includes(`id="${heading}"`), target === page, `${page} #${heading}`)
      }
    }
  }
})

test('bookmarks for moved headings point at the original section in its new article', () => {
  for (const [page, ids] of Object.entries(guideArticles)) {
    for (const id of ids) {
      if (['安装与升级插件', '国内直播', '海外直播', '选择反馈渠道', '提供复现信息'].includes(id)) continue
      assert.equal(movedGuideSection('#' + encodeURIComponent(id)), page === 'guide' ? undefined : '/' + page, id)
    }
  }
  for (const hash of ['', '#%', '#unknown']) assert.equal(movedGuideSection(hash), undefined)
})

test('all articles share navigation, reading metadata, an outline and related links', () => {
  for (const name of [...Object.keys(guideArticles), 'software', 'download', 'plugins/bili_live', ...plugins.map(p => 'plugins/' + p.id)]) {
    const html = read(name)
    assert.equal((html.match(/<h1\b/g) || []).length, 1, name)
    assert.equal((html.match(/class="doc-meta"/g) || []).length, 1, name)
    assert.match(html, /约 \d+ 字 · 阅读 \d+ 分钟/)
    assert.match(html, /class="doc-trail"[\s\S]*?aria-current="page"/)
    assert.ok(html.includes('class="VPSidebar"'), name)
    const toggle = within(html, /<button[^>]*class="doc-sidebar-toggle"[^>]*>/)
    assert.ok(html.includes('id="VPSidebarNav"') && toggle.includes('aria-controls="VPSidebarNav"'), name)
    assert.ok(toggle.includes('aria-expanded="true"') && toggle.includes('aria-label="收起左侧目录"'), name)
    assert.ok(html.includes('class="VPDocAsideOutline'), name)
    assert.ok(html.includes('aria-label="打印本页"'), name)
    const related = within(html, /<nav class="doc-related"[\s\S]*?<\/nav>/)
    assert.ok(related.includes(`href="${base}guide/feedback"`), name)
    assert.ok(html.includes(`href="${base}plugins/#contributors"`))
    assert.ok(html.includes('id="qq-feedback"'), name)
  }
  for (const name of ['index', 'plugins/index']) {
    assert.doesNotMatch(read(name), /class="(?:doc-trail|doc-meta|VPSidebar|doc-sidebar-toggle)"/)
  }
  const nav = within(read('guide'), /<aside[^>]*class="VPSidebar"[^>]*>[\s\S]*?<\/aside>/)
  for (const p of plugins) assert.ok(nav.includes(`href="${base}plugins/${p.id}"`), p.id)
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
    else assert.ok(within(detail, /<main\b[\s\S]*?<\/main>/).includes(`href="${base}guide/plugins"`), plugin.id)
  }
})

test('platform groups expand into independent releases without counting legacy bundles twice', () => {
  const all = catalogEntries('全部', '')
  const total = plugins.filter(p => !platformGroups[p.id]).length
  assert.deepEqual(all, displayPlugins)
  assert.equal(countPlugins(all), total)
  assert.ok(read('index').includes(total + ' 款插件'))
  const catalog = read('plugins/index')
  assert.ok(catalog.includes(total + ' 个插件'))
  for (const [category, group, ids] of [
    ['国内直播', 'domestic_live', ['huya_live', 'douyu_live', 'douyin_live', 'qie_live', 'tencent_video_live']],
    ['海外直播', 'global_live', ['twitch_live', 'youtube_live', 'chzzk_live']]
  ]) {
    const entries = catalogEntries(category, '')
    assert.deepEqual(entries.map(p => p.id), ids)
    assert.equal(countPlugins(entries), ids.length)
    const groupLink = base + 'plugins/' + group + '#下载选择'
    const controls = catalog.match(/<a\b[^>]+>/g).filter(tag => tag.includes('href="' + groupLink + '"'))
    assert.equal(controls.length, 2)
    for (const tag of controls) assert.ok(tag.includes('target="_self"'), 'avoid capture by the VitePress router')
    const detail = read('plugins/' + group)
    for (const p of entries) {
      assert.ok(detail.includes('href="' + base + 'plugins/' + p.id + '"'))
      assert.ok(detail.includes('href="' + (p.mirror || p.download) + '"'))
      assert.ok(!p.platformPlugins && p.icons.length)
    }
  }
  assert.deepEqual(catalogEntries('国内直播', 'YouTube'), [])
  for (const [term, id] of [['YouTube', 'youtube_live'], ['企鹅', 'qie_live'], ['腾讯视频', 'tencent_video_live'],
    ['DD 轨迹', 'ddtracker'], ['LAPLACE-dragon', 'ddtracker'], ['ddtracker', 'ddtracker']]) {
    assert.deepEqual(catalogEntries('全部', term).map(p => p.id), [id])
  }
})

test('community credits link local portraits to the correct profiles and point to the author’s repository', () => {
  const catalog = read('plugins/index')
  const credits = within(catalog, /<section id="contributors"[\s\S]*?<\/section>/)
  const profiles = credits.match(/<a\b[^>]*>[\s\S]*?<\/a>/g)
  const logins = new Set(['Lanpropro', 'Mrhaimian', 'reon-nynes', 'Soraray',
    ...plugins.map(p => p.communityAuthor).filter(Boolean)].map(login => login.toLowerCase()))
  logins.delete('sarff11')
  assert.equal(profiles.length, logins.size)
  assert.ok(!credits.toLowerCase().includes('sarff11'))
  assert.ok(plugins.filter(p => p.communityAuthor?.toLowerCase() === 'nier4ever').length >= 5)
  for (const { login, avatar, works } of pluginContributors()) {
    assert.ok(logins.delete(login.toLowerCase()), login)
    const link = profiles.find(tag => tag.includes('href="https://github.com/' + login + '"'))
    assert.ok(link?.includes('rel="noopener noreferrer"'), login)
    if (avatar) {
      const [, image] = link.match(/<img[^>]*src="([^"]+)"/)
      assert.equal(image, base + 'contributors/' + avatar)
      assert.ok(readFileSync(new URL('../docs/.vitepress/dist/' + image.slice(base.length), import.meta.url)).length > 0)
    } else assert.ok(link.includes('class="initial"'))
    if (works.length > 1) {
      assert.ok(credits.includes(works.length + ' 款插件'))
      const tooltip = credits.split('id="works-' + login + '"')[1].split('</ul>')[0]
      assert.equal((tooltip.match(/<li\b/g) || []).length, works.length)
    }
  }
  assert.equal(logins.size, 0)
  const tracker = plugins.find(p => p.id === 'ddtracker')
  assert.equal(tracker.communityAuthor, 'laplace-dragon')
  assert.ok(catalog.includes('社区插件 · @' + tracker.communityAuthor))
  const page = read('plugins/ddtracker')
  assert.ok(page.includes('https://github.com/laplace-dragon/DDTracker-CE/issues'))
  assert.ok(page.includes('最低软件版本 v' + tracker.minAppVersion))
  assert.ok(read('download').includes('旧组合包已停止维护'))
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
