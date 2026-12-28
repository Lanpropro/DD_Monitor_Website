import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitepress'
import { readingInfo, sidebar } from './handbook.mjs'
import versions from '../data/software-history.json' with { type: 'json' }

const base = process.env.SITE_BASE || '/DD_Monitor_Website/'
const hostname = 'https://ddmonitor.top'

export default defineConfig({
  lang: 'zh-CN',
  title: '个人工具助手',
  description: 'DD 监控室 CE 是免费的 Windows 多平台直播同屏观看工具，支持多画面布局、独立音量控制、弹幕与平台插件扩展。提供软件下载、功能介绍和使用帮助。',
  base,
  cleanUrls: true,
  lastUpdated: true,
  markdown: { config: readingInfo },
  appearance: 'dark',
  head: [
    ['link', { rel: 'icon', type: 'image/png', href: `${base}app-icon.png` }],
    ['meta', { name: 'msvalidate.01', content: 'D61A2B4684282295EBCEC08CE03541F6' }],
    ['meta', { name: 'google-site-verification', content: 'DcaYRcnYrK1c7coKJIsiQzx5su8JjqrCVy4jUXPM3uM' }]
  ],
  sitemap: {
    hostname,
    transformItems: items => items.filter(item => item.url !== '404' && !item.url.startsWith('public/'))
  },
  transformHead({ pageData, siteConfig }) {
    if (pageData.relativePath === '404.md' || pageData.relativePath.startsWith('public/')) {
      return [['meta', { name: 'robots', content: 'noindex' }]]
    }
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const head = [['link', { rel: 'canonical', href: `${hostname}/${path}` }]]
    if (pageData.relativePath === 'index.md') {
      // 跨页导航使用完整模块。首屏图片发起请求前就加载它们，避免点击后等待低优先级预取。
      const { outDir, assetsDir } = siteConfig
      for (const file of readdirSync(join(outDir, assetsDir))) {
        if (/^(software|plugins_index)\.md\.[^.]+\.js$/.test(file)) {
          head.push(['link', { rel: 'modulepreload', href: `${base}${assetsDir}/${file}`, fetchpriority: 'high' }])
        }
      }
    }
    return head
  },
  themeConfig: {
    logo: '/app-icon.png',
    siteTitle: 'DD 监控室 CE',
    sidebar,
    search: { provider: 'local', options: {
      // 本地搜索只处理 Markdown，给 Vue 时间线补上每个版本的独立搜索锚点。
      _render(source, env, md) {
        if (env.relativePath === 'changelog.md') {
          for (const { tag, changes } of versions) {
            source += `\n\n## 版本 ${tag} {#${tag}}\n\n<p>${md.utils.escapeHtml(changes.join(' '))}</p>\n`
          }
        }
        const html = md.render(source, env)
        return env.frontmatter?.search === false ? '' : html
      },
      locales: { root: { translations: {
      button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索', footer: {
        selectText: '选择', navigateText: '切换', closeText: '关闭'
      } }
    } } } } },
    outline: { label: '此页内容', level: [2, 3] },
    docFooter: { prev: '上一页', next: '下一页' },
    darkModeSwitchLabel: '外观',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '返回顶部',
    socialLinks: [{ icon: 'github', link: 'https://github.com/Lanpropro/DD_Monitor_CE' }],
    footer: {
      message: '基于 DD监控室的二次开发 · LGPL-2.1 · 平台标识仅用于来源识别',
      copyright: `DD 监控室 CE · 软件与插件分别维护<span class="footer-contact">
        <a href="https://space.bilibili.com/193559518" target="_blank" rel="noopener noreferrer">B 站主页 ↗</a>
        <span id="qq-feedback" tabindex="-1">QQ 群：1137444883</span>
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">浙ICP备2026109212号-1</a>
        <a href="https://beian.mps.gov.cn/#/query/webSearch?code=33019202003453" target="_blank" rel="noopener noreferrer"><img src="${base}gongan.png" width="18" height="20" alt="">浙公网安备33019202003453号</a>
      </span>`
    }
  }
})
