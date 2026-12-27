import { displayPlugins } from '../data/plugin-display.mjs'

const pluginLink = plugin => ({ text: plugin.name, link: '/plugins/' + plugin.id })
const platforms = displayPlugins.filter(plugin => plugin.platformPlugins)

// 和下载目录共用平台分组，新增插件时同步产生文档链接。
export const sidebar = [
  { text: '快速开始', collapsed: false, items: [
    { text: '从下载到第一面直播墙', link: '/guide' },
    { text: '软件功能介绍', link: '/software' },
    { text: '下载与兼容性', link: '/download' },
    { text: '更新日志', link: '/changelog' },
    { text: '安装与升级插件', link: '/guide/plugins' }
  ] },
  { text: '直播平台', collapsed: false, items: [
    { text: '添加其他平台直播间', link: '/guide/platforms' },
    { text: 'B 站直播互动', link: '/plugins/bili_live' },
    ...platforms.map(group => ({
      ...pluginLink(group), collapsed: true, items: group.platformPlugins.map(pluginLink)
    }))
  ] },
  { text: '插件功能', collapsed: false, items: [
    { text: '浏览全部插件', link: '/plugins/' },
    ...displayPlugins.filter(plugin => !plugin.platformPlugins).map(pluginLink)
  ] },
  { text: '帮助与贡献', collapsed: false, items: [
    { text: '常见问题', link: '/guide/faq' },
    { text: '反馈问题', link: '/guide/feedback' },
    { text: '贡献插件', link: '/guide/contribute' }
  ] }
]

// 只统计读者能看见的 Markdown 文字。汉字逐字计，英文和数字按词计。
export function readingInfo(md) {
  md.core.ruler.push('reading-info', ({ tokens, env, Token }) => {
    if (!env.relativePath || !env.frontmatter || env.frontmatter.layout === 'page') return
    const text = tokens.flatMap(token => token.children || [])
      .filter(child => child.type === 'text' || child.type === 'code_inline')
      .map(child => child.content).join(' ')
    const words = text.match(/\p{Script=Han}|[\p{Script=Latin}\d]+/gu)?.length
    if (!words) return
    env.frontmatter.readingWords = words
    const title = tokens.findIndex(token => token.type === 'heading_close' && token.tag === 'h1')
    if (title < 0) return
    const meta = new Token('html_block', '', 0)
    meta.content = '<DocMeta />\n'
    tokens.splice(title + 1, 0, meta)
  })
}
